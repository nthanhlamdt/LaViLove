/**
 * Tâm trạng và nhật ký cảm xúc (bước 2.4).
 * Tâm trạng "chỉ mình tôi" KHÔNG BAO GIỜ được gửi cho người kia (mục 5 của plan.md).
 */
import { Router } from 'express';
import { z } from 'zod';
import { Mood, User } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { todayKey } from '../utils/day.js';
import { logActivity } from '../services/activity.js';
import { trackQuest } from '../services/quests.js';

export const moodRoutes = Router();
moodRoutes.use(requireAuth, requireCouple);

export const MOODS = ['happy', 'loved', 'calm', 'tired', 'sad', 'angry', 'excited'] as const;

type MoodDoc = InstanceType<typeof Mood>;

export function publicMood(m: MoodDoc) {
  return {
    id: String(m._id),
    userId: String(m.userId),
    day: m.day,
    mood: m.mood,
    note: m.note ?? null,
    shared: m.shared,
    updatedAt: m.get('updatedAt') as Date,
  };
}

const moodSchema = z.object({
  mood: z.enum(MOODS, 'Hãy chọn một cảm xúc'),
  note: z.string().trim().max(300, 'Ghi chú tối đa 300 ký tự').nullable().optional(),
  shared: z.boolean().optional(),
});

/** PUT /moods/today: đặt hoặc đổi tâm trạng hôm nay của mình */
moodRoutes.put('/today', async (req, res) => {
  const body = parseBody(moodSchema, req);
  const day = todayKey();
  const existing = await Mood.findOne({ userId: req.userId, day });

  let shared = body.shared;
  if (shared === undefined) {
    if (existing) shared = existing.shared;
    else shared = (await User.findById(req.userId).select('settings'))?.settings?.moodSharedByDefault ?? true;
  }

  const mood = await Mood.findOneAndUpdate(
    { userId: req.userId, day },
    { $set: { coupleId: req.coupleId, mood: body.mood, note: body.note ?? null, shared } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );

  // Chỉ báo lên trang chủ người kia khi chia sẻ, và mỗi ngày một lần
  if (shared && !existing?.shared) {
    await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'set_mood', refId: mood._id, summary: 'đã chia sẻ tâm trạng hôm nay' });
  }
  await trackQuest(req.userId!, req.coupleId!, 'set_mood');
  res.json({ mood: publicMood(mood) });
});

const monthQuery = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/, 'Tháng phải có dạng YYYY-MM').optional() });

/** GET /moods?month=2026-12: lịch tâm trạng tháng, của mình (tất cả) và của người ấy (chỉ phần chia sẻ) */
moodRoutes.get('/', async (req, res) => {
  const parsed = monthQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Tham số không hợp lệ');
  const month = parsed.data.month ?? todayKey().slice(0, 7);
  const range = { $gte: `${month}-01`, $lte: `${month}-31` };

  const [mine, partner] = await Promise.all([
    Mood.find({ userId: req.userId, day: range }).sort({ day: 1 }),
    Mood.find({ userId: req.partnerId, coupleId: req.coupleId, day: range, shared: true }).sort({ day: 1 }),
  ]);
  res.json({ month, mine: mine.map(publicMood), partner: partner.map(publicMood) });
});
