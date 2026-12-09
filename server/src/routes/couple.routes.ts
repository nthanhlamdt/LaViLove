/**
 * Thiết lập cặp đôi (bước 1.5) và ngày kỷ niệm (bước 1.6)
 */
import { Router } from 'express';
import { z } from 'zod';
import { Activity, Anniversary, Couple, Letter, Message, Mood } from '../models/index.js';
import { todayKey } from '../utils/day.js';
import { publicMood } from './mood.routes.js';
import { publicMessage } from './message.routes.js';
import { onThisDay } from './memory.routes.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { publicCouple } from '../utils/serialize.js';
import { disconnectCouple } from '../services/couple.js';
import { getBoard, streakView } from '../services/quests.js';

export const coupleRoutes = Router();
coupleRoutes.use(requireAuth, requireCouple);

const coupleSchema = z.object({
  startDate: z.coerce.date().refine((d) => d <= new Date(), 'Ngày bắt đầu yêu không thể ở tương lai').nullable().optional(),
  nickname: z.string().trim().max(40, 'Tên cặp tối đa 40 ký tự').nullable().optional(),
  coverPhotoUrl: z.string().url().startsWith('https://res.cloudinary.com/', 'Ảnh phải tải qua app').nullable().optional(),
});

/** PATCH /couple: cả hai người đều sửa được thông tin chung */
coupleRoutes.patch('/', async (req, res) => {
  const body = parseBody(coupleSchema, req);
  const couple = await Couple.findByIdAndUpdate(req.coupleId, { $set: body }, { new: true });
  if (!couple) throw new HttpError(404, 'Không tìm thấy cặp đôi');
  res.json({ couple: publicCouple(couple) });
});

const anniversarySchema = z.object({
  title: z.string().trim().min(1, 'Hãy đặt tên cho ngày này').max(60),
  date: z.coerce.date(),
  repeatsYearly: z.boolean().default(true),
});

function publicAnniversary(a: InstanceType<typeof Anniversary>) {
  return {
    id: String(a._id),
    title: a.title,
    date: a.date,
    repeatsYearly: a.repeatsYearly,
    createdBy: String(a.createdBy),
  };
}

coupleRoutes.get('/anniversaries', async (req, res) => {
  const list = await Anniversary.find({ coupleId: req.coupleId }).sort({ date: 1 });
  res.json({ anniversaries: list.map(publicAnniversary) });
});

coupleRoutes.post('/anniversaries', async (req, res) => {
  const body = parseBody(anniversarySchema, req);
  const a = await Anniversary.create({ ...body, coupleId: req.coupleId, createdBy: req.userId });
  res.status(201).json({ anniversary: publicAnniversary(a) });
});

/** Ngày kỷ niệm là đồ chung nhưng chỉ người tạo được sửa/xoá (mục 5 của plan.md) */
async function findOwnAnniversary(id: string, coupleId: string, userId: string) {
  const a = await Anniversary.findOne({ _id: id, coupleId }).catch(() => null);
  if (!a) throw new HttpError(404, 'Không tìm thấy ngày kỷ niệm');
  if (String(a.createdBy) !== userId) throw new HttpError(403, 'Chỉ người tạo mới sửa hoặc xoá được');
  return a;
}

coupleRoutes.patch('/anniversaries/:id', async (req, res) => {
  const body = parseBody(anniversarySchema.partial(), req);
  const a = await findOwnAnniversary(String(req.params.id), req.coupleId!, req.userId!);
  a.set(body);
  await a.save();
  res.json({ anniversary: publicAnniversary(a) });
});

coupleRoutes.delete('/anniversaries/:id', async (req, res) => {
  const a = await findOwnAnniversary(String(req.params.id), req.coupleId!, req.userId!);
  await a.deleteOne();
  res.json({ ok: true });
});

/**
 * GET /couple/home: phần "sống" của trang chủ (giai đoạn 2):
 * tâm trạng hôm nay, lời nhắn mới của người ấy, thư đang chờ, hoạt động gần đây.
 */
coupleRoutes.get('/home', async (req, res) => {
  const day = todayKey();
  const now = new Date();
  const [myMood, partnerMood, unseen, letters, activities, memoriesToday, myBoard, partnerBoard, coupleDoc] = await Promise.all([
    Mood.findOne({ userId: req.userId, day }),
    Mood.findOne({ userId: req.partnerId, coupleId: req.coupleId, day, shared: true }),
    Message.find({ coupleId: req.coupleId, senderId: req.partnerId, seenAt: null, kind: { $in: ['love', 'good_morning', 'good_night'] } })
      .sort({ createdAt: -1 }),
    Letter.find({ coupleId: req.coupleId, authorId: req.partnerId, openedAt: null }).select('opensAt'),
    Activity.find({ coupleId: req.coupleId }).sort({ createdAt: -1 }).limit(10),
    onThisDay(req.coupleId!, req.userId!),
    getBoard(req.userId!, req.coupleId!),
    getBoard(req.partnerId!, req.coupleId!),
    Couple.findById(req.coupleId).select('streak'),
  ]);

  res.json({
    moods: { mine: myMood ? publicMood(myMood) : null, partner: partnerMood ? publicMood(partnerMood) : null },
    messages: { unseenCount: unseen.length, latest: unseen[0] ? publicMessage(unseen[0]) : null },
    letters: {
      waiting: letters.length,
      readyToOpen: letters.filter((l) => l.opensAt <= now).length,
    },
    // Ngày này năm xưa (bước 4.6)
    onThisDay: memoriesToday,
    // Nhiệm vụ hôm nay và chuỗi đồng lòng (để nhắc ngay trên trang chủ)
    quests: {
      mine: { done: myBoard.quests.filter((q) => q.doneAt).length, total: myBoard.quests.length },
      partner: { done: partnerBoard.quests.filter((q) => q.doneAt).length, total: partnerBoard.quests.length },
      streak: streakView(coupleDoc?.streak),
    },
    activities: activities.map((a) => ({
      id: String(a._id),
      type: a.type,
      summary: a.summary ?? '',
      actorId: String(a.actorId),
      mine: String(a.actorId) === req.userId,
      createdAt: a.get('createdAt') as Date,
    })),
  });
});

/**
 * POST /couple/disconnect: một người bấm là đủ (bước 9.4).
 * Không gian bị khoá ngay; giữ dữ liệu 30 ngày, ghép lại bằng mã mới thì dữ liệu cũ trở lại.
 */
coupleRoutes.post('/disconnect', async (req, res) => {
  const couple = await disconnectCouple(req.coupleId!, req.userId!);
  if (!couple) throw new HttpError(409, 'Cặp đôi đã ngắt kết nối rồi');
  res.json({ ok: true, deleteAfter: couple.deleteAfter });
});
