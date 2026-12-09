import { Router } from 'express';
import { z } from 'zod';
import { Anniversary, Couple, User } from '../models/index.js';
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
    })
    .optional(),
});

/** PATCH /me: sửa hồ sơ của chính mình */
meRoutes.patch('/', async (req, res) => {
  const { settings, ...body } = parseBody(profileSchema, req);
  const update: Record<string, unknown> = { ...body };
  if (settings?.theme) update['settings.theme'] = settings.theme;
  if (settings?.moodSharedByDefault !== undefined) update['settings.moodSharedByDefault'] = settings.moodSharedByDefault;

  const user = await User.findByIdAndUpdate(req.userId, { $set: update }, { new: true, runValidators: true });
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
