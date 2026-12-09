/**
 * Câu hỏi hôm nay (bước 2.2) và lịch sử câu hỏi (bước 2.3).
 *
 * Luật (mục 5 của plan.md):
 * - Mỗi người trả lời riêng. Chưa trả lời thì KHÔNG được xem câu trả lời của người kia.
 * - Chỉ sửa được câu trả lời của mình khi người kia chưa trả lời.
 * - Cả hai trả lời xong thì câu hỏi "mở", hai câu trả lời hiện song song.
 */
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { DailyQuestion, Question } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { todayKey } from '../utils/day.js';
import { logActivity, notify } from '../services/activity.js';
import { awardPoints, POINTS } from '../services/points.js';
import { trackQuest } from '../services/quests.js';

export const dailyRoutes = Router();
dailyRoutes.use(requireAuth, requireCouple);

type DailyDoc = InstanceType<typeof DailyQuestion>;
type QuestionDoc = InstanceType<typeof Question>;

/** Gói một ngày câu hỏi để gửi về app, giấu câu trả lời của người kia nếu mình chưa trả lời */
function view(dq: DailyDoc, question: QuestionDoc | null, userId: string) {
  const mine = dq.answers.find((a) => String(a.userId) === userId);
  const theirs = dq.answers.find((a) => String(a.userId) !== userId);
  const revealed = Boolean(mine && theirs);
  return {
    id: String(dq._id),
    day: dq.day,
    question: question
      ? { id: String(question._id), text: question.text, topic: question.topic }
      : { id: String(dq.questionId), text: '(Câu hỏi đã bị xoá)', topic: 'general' },
    mine: mine ? { text: mine.text, answeredAt: mine.answeredAt } : null,
    partner: theirs
      ? { answered: true, ...(mine ? { text: theirs.text, answeredAt: theirs.answeredAt } : {}) }
      : { answered: false },
    revealed,
    // Được sửa khi: là hôm nay, mình đã trả lời, người kia chưa
    canEdit: dq.day === todayKey() && Boolean(mine) && !theirs,
  };
}

/** Chọn ngẫu nhiên một câu cặp đôi chưa gặp; hết câu mới thì cho lặp lại */
async function pickQuestion(coupleId: Types.ObjectId) {
  const used = await DailyQuestion.distinct('questionId', { coupleId });
  const base = { active: true, $or: [{ coupleId: null }, { coupleId }] };
  for (const match of [{ ...base, _id: { $nin: used } }, base]) {
    const [q] = await Question.aggregate<{ _id: Types.ObjectId }>([{ $match: match }, { $sample: { size: 1 } }]);
    if (q) return q._id;
  }
  throw new HttpError(503, 'Chưa có câu hỏi nào trong ngân hàng. Hãy chạy "npm run seed" trên máy chủ.');
}

/** Lấy câu hỏi của hôm nay; chưa có thì tạo. Hai người mở cùng lúc vẫn ra cùng một câu. */
async function getOrCreateToday(coupleId: string) {
  const day = todayKey();
  const cid = new Types.ObjectId(coupleId);
  const existing = await DailyQuestion.findOne({ coupleId: cid, day });
  if (existing) return existing;
  try {
    return await DailyQuestion.create({ coupleId: cid, day, questionId: await pickQuestion(cid) });
  } catch (err) {
    // Người kia vừa tạo trước một chút (trùng khoá coupleId + day) → dùng câu của họ
    if ((err as { code?: number }).code === 11000) {
      const dq = await DailyQuestion.findOne({ coupleId: cid, day });
      if (dq) return dq;
    }
    throw err;
  }
}

/** GET /daily/today */
dailyRoutes.get('/today', async (req, res) => {
  const dq = await getOrCreateToday(req.coupleId!);
  const question = await Question.findById(dq.questionId);
  res.json({ daily: view(dq, question, req.userId!) });
});

const answerSchema = z.object({
  text: z.string().trim().min(1, 'Hãy viết câu trả lời nhé').max(2000, 'Câu trả lời tối đa 2000 ký tự'),
});

/** POST /daily/today/answer: trả lời lần đầu, hoặc sửa khi người kia chưa trả lời */
dailyRoutes.post('/today/answer', async (req, res) => {
  const { text } = parseBody(answerSchema, req);
  const me = new Types.ObjectId(req.userId);
  const partner = new Types.ObjectId(req.partnerId);
  const today = await getOrCreateToday(req.coupleId!);
  const already = today.answers.some((a) => String(a.userId) === req.userId);

  // Cập nhật "nguyên tử" để hai người bấm cùng lúc cũng không sai luật
  const dq = already
    ? await DailyQuestion.findOneAndUpdate(
        { _id: today._id, answers: { $elemMatch: { userId: me } }, 'answers.userId': { $ne: partner } },
        { $set: { 'answers.$.text': text, 'answers.$.answeredAt': new Date() } },
        { returnDocument: 'after' },
      )
    : await DailyQuestion.findOneAndUpdate(
        { _id: today._id, 'answers.userId': { $ne: me } },
        { $push: { answers: { userId: me, text, answeredAt: new Date() } } },
        { returnDocument: 'after' },
      );
  if (!dq) throw new HttpError(409, 'Người ấy đã trả lời rồi, câu trả lời của bạn không sửa được nữa');

  const bothDone = dq.answers.length >= 2;
  if (bothDone && !dq.revealedAt) {
    dq.revealedAt = new Date();
    await dq.save();
  }

  if (!already) {
    await logActivity({
      coupleId: req.coupleId!,
      actorId: req.userId!,
      type: 'answered_question',
      refId: dq._id,
      summary: 'đã trả lời câu hỏi hôm nay',
    });
    // Trả lời câu hỏi hôm nay được cộng điểm (bước 3.3); lần sửa không cộng thêm
    await awardPoints({ coupleId: req.coupleId!, userId: req.userId!, amount: POINTS.dailyAnswer, reason: 'daily_question', refId: dq._id });
    await trackQuest(req.userId!, req.coupleId!, 'answer_daily');
    const data = { screen: 'today' };
    if (bothDone) notify(req.partnerId!, 'dailyQuestion', 'Câu hỏi hôm nay đã mở 💞', 'Cả hai đã trả lời. Vào xem câu trả lời của nhau nhé!', data);
    else notify(req.partnerId!, 'dailyQuestion', 'Người ấy đã trả lời 💌', 'Trả lời câu hỏi hôm nay để xem người ấy nói gì nhé!', data);
  }

  const question = await Question.findById(dq.questionId);
  res.json({ daily: view(dq, question, req.userId!) });
});

const historyQuery = z.object({
  before: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** GET /daily/history?before=YYYY-MM-DD&limit=20: các ngày trước, mới nhất trước */
dailyRoutes.get('/history', async (req, res) => {
  const parsed = historyQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, 'Tham số không hợp lệ');
  const { before, limit } = parsed.data;

  const days = await DailyQuestion.find({ coupleId: req.coupleId, day: { $lt: before ?? todayKey() } })
    .sort({ day: -1 })
    .limit(limit + 1);
  const page = days.slice(0, limit);
  const questions = await Question.find({ _id: { $in: page.map((d) => d.questionId) } });
  const byId = new Map(questions.map((q) => [String(q._id), q]));

  res.json({
    items: page.map((d) => view(d, byId.get(String(d.questionId)) ?? null, req.userId!)),
    nextBefore: days.length > limit ? page[page.length - 1].day : null,
  });
});
