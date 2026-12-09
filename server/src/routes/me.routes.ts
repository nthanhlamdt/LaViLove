import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { Anniversary, Couple, PasswordReset, User } from '../models/index.js';
import { THEME_PACKS, type ThemeKey } from '../seed/garden.js';
import { disconnectCouple } from '../services/couple.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { publicCouple, publicUser } from '../utils/serialize.js';
import { daysTogether, upcomingEvents } from '../utils/events.js';

export const meRoutes = Router();
meRoutes.use(requireAuth);

/**
 * GET /me: mọi thứ app cần khi mở lên.
 * Có cặp đôi thì trả thêm người ấy, số ngày yêu, kỷ niệm sắp tới.
 */
meRoutes.get('/', async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, 'Tài khoản không còn tồn tại');

  const couple = user.coupleId ? await Couple.findById(user.coupleId) : null;
  if (!couple || couple.status !== 'active') {
    res.json({ user: publicUser(user, { self: true }), couple: null, partner: null });
    return;
  }

  const partnerId = couple.members.find((m) => String(m) !== String(user._id));
  const [partner, anniversaries] = await Promise.all([
    User.findById(partnerId),
    Anniversary.find({ coupleId: couple._id }).sort({ date: 1 }),
  ]);

  res.json({
    user: publicUser(user, { self: true }),
    partner: partner ? publicUser(partner) : null,
    couple: {
      ...publicCouple(couple),
      daysTogether: daysTogether(couple.startDate),
      upcoming: upcomingEvents({
        startDate: couple.startDate,
        members: [user, partner].filter((u) => u !== null),
        anniversaries,
      }),
    },
  });
});

const profileSchema = z.object({
  displayName: z.string().trim().min(1, 'Tên không được trống').max(40).optional(),
  avatarUrl: z.string().url().startsWith('https://res.cloudinary.com/', 'Ảnh phải tải qua app').nullable().optional(),
  birthday: z.coerce.date().refine((d) => d <= new Date(), 'Ngày sinh không hợp lệ').nullable().optional(),
  interests: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
  settings: z
    .object({
      theme: z.enum(['light', 'dark', 'system']).optional(),
      moodSharedByDefault: z.boolean().optional(),
      colorPack: z.enum(THEME_PACKS.map((t) => t.key) as [ThemeKey, ...ThemeKey[]]).optional(),
      // Bật/tắt từng loại thông báo và giờ chào sáng/tối (bước 9.1). Giờ để null = không nhắc
      notifications: z
        .object({
          messages: z.boolean().optional(),
          dailyQuestion: z.boolean().optional(),
          challenges: z.boolean().optional(),
          games: z.boolean().optional(),
          dates: z.boolean().optional(),
          morningTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải có dạng HH:mm').nullable().optional(),
          eveningTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải có dạng HH:mm').nullable().optional(),
        })
        .optional(),
    })
    .optional(),
});

/** PATCH /me: sửa hồ sơ của chính mình */
meRoutes.patch('/', async (req, res) => {
  const { settings, ...body } = parseBody(profileSchema, req);
  const update: Record<string, unknown> = { ...body };
  if (settings?.theme) update['settings.theme'] = settings.theme;
  if (settings?.moodSharedByDefault !== undefined) update['settings.moodSharedByDefault'] = settings.moodSharedByDefault;
  for (const [k, v] of Object.entries(settings?.notifications ?? {})) if (v !== undefined) update[`settings.notifications.${k}`] = v;
  if (settings?.colorPack) {
    // Bộ màu chỉ dùng được khi cặp đôi đã đạt cấp mở khoá (bước 7.4)
    const level = await coupleLevel(req.userId!);
    const pack = THEME_PACKS.find((t) => t.key === settings.colorPack)!;
    if (level < pack.minLevel) throw new HttpError(403, `Bộ màu "${pack.name}" mở khi cặp đôi đạt cấp ${pack.minLevel}`);
    update['settings.colorPack'] = settings.colorPack;
  }

  const user = await User.findByIdAndUpdate(req.userId, { $set: update }, { returnDocument: 'after', runValidators: true });
  if (!user) throw new HttpError(401, 'Tài khoản không còn tồn tại');
  res.json({ user: publicUser(user, { self: true }) });
});

const pushSchema = z.object({ token: z.string().min(10).max(200) });

/** POST /me/push-token: lưu mã nhận thông báo của điện thoại này */
meRoutes.post('/push-token', async (req, res) => {
  const { token } = parseBody(pushSchema, req);
  await User.updateOne({ _id: req.userId }, { $addToSet: { pushTokens: token } });
  res.json({ ok: true });
});

/** DELETE /me/push-token: khi đăng xuất, điện thoại này thôi nhận thông báo */
meRoutes.delete('/push-token', async (req, res) => {
  const { token } = parseBody(pushSchema, req);
  await User.updateOne({ _id: req.userId }, { $pull: { pushTokens: token } });
  res.json({ ok: true });
});

/** Cấp độ của cặp đôi hiện tại (chưa ghép đôi thì cấp 1) */
async function coupleLevel(userId: string) {
  const user = await User.findById(userId).select('coupleId');
  const couple = user?.coupleId ? await Couple.findById(user.coupleId).select('level status') : null;
  return couple?.status === 'active' ? couple.level : 1;
}

/** GET /me/themes: các bộ màu, bộ nào đã mở theo cấp độ */
meRoutes.get('/themes', async (req, res) => {
  const level = await coupleLevel(req.userId!);
  res.json({ level, themes: THEME_PACKS.map((t) => ({ ...t, unlocked: level >= t.minLevel })) });
});

/**
 * DELETE /me: xoá tài khoản (bước 9.5). Cần nhập lại mật khẩu.
 * Đang có cặp đôi thì tự ngắt kết nối trước (dữ liệu chung giữ 30 ngày rồi xoá).
 */
meRoutes.delete('/', async (req, res) => {
  const { password } = parseBody(z.object({ password: z.string().min(1, 'Hãy nhập mật khẩu để xác nhận') }), req);
  const user = await User.findById(req.userId).select('+passwordHash');
  if (!user) throw new HttpError(401, 'Tài khoản không còn tồn tại');
  if (!(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(400, 'Mật khẩu không đúng');
  if (user.coupleId) await disconnectCouple(String(user.coupleId), String(user._id)).catch(() => undefined);
  await PasswordReset.deleteMany({ userId: user._id });
  await user.deleteOne();
  res.json({ ok: true });
});
