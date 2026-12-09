/**
 * Trợ lý AI (giai đoạn 8) qua OpenRouter. Mỗi cặp đôi có giới hạn số lần gọi mỗi ngày.
 * AI chỉ gợi ý; hai bạn bấm "Thêm" thì câu hỏi/thử thách mới vào ngân hàng riêng của cặp.
 */
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import {
  AiSummary, AiUsage, Challenge, CoupleChallenge, DailyQuestion, GameSession, JournalEntry, Media, Memory, Question, Trip, User, WishlistItem,
} from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { todayKey } from '../utils/day.js';
import { env } from '../config/env.js';
import { AiError, suggestChallenges, suggestDateIdeas, suggestQuestions, summarizeMonth, useAiQuota as takeQuota } from '../services/ai.js';
import { configured } from '../config/env.js';

/** Kiểm tra đã cấu hình AI trước rồi mới trừ lượt (chưa có khoá thì không mất lượt) */
async function useAiQuota(coupleId: string) {
  if (!configured.ai) throw new AiError('Chưa có OPENROUTER_API_KEY trong .env.local', 503);
  return takeQuota(coupleId);
}
import { CHALLENGE_CATEGORIES } from '../models/challenge.model.js';

export const aiRoutes = Router();
aiRoutes.use(requireAuth, requireCouple);

/** Sở thích của cả hai (từ hồ sơ) để AI gợi ý đúng gu */
async function interestsOf(userId: string, partnerId: string) {
  const users = await User.find({ _id: { $in: [userId, partnerId] } }).select('interests');
  return [...new Set(users.flatMap((u) => u.interests))];
}

/** GET /ai/usage: đã dùng bao nhiêu lượt hôm nay */
aiRoutes.get('/usage', async (req, res) => {
  const u = await AiUsage.findOne({ coupleId: req.coupleId, day: todayKey() });
  res.json({ used: u?.count ?? 0, limit: env.AI_DAILY_LIMIT_PER_COUPLE });
});

/** POST /ai/questions: gợi ý 5 câu hỏi trò chuyện */
aiRoutes.post('/questions', async (req, res) => {
  await useAiQuota(req.coupleId!);
  const { data } = await suggestQuestions(await interestsOf(req.userId!, req.partnerId!), 5);
  const questions = (data.questions ?? []).filter((q) => typeof q === 'string' && q.trim()).map((q) => q.trim().slice(0, 300)).slice(0, 8);
  if (!questions.length) throw new HttpError(502, 'AI chưa nghĩ ra câu nào, thử lại nhé');
  res.json({ questions });
});

/** POST /ai/questions/add: thêm câu đã chọn vào ngân hàng câu hỏi của cặp (câu hỏi mỗi ngày sẽ dùng) */
aiRoutes.post('/questions/add', async (req, res) => {
  const { texts } = parseBody(z.object({ texts: z.array(z.string().trim().min(5).max(300)).min(1).max(10) }), req);
  const docs = await Question.insertMany(texts.map((text) => ({ text, topic: 'ai', source: 'ai', coupleId: req.coupleId })));
  res.status(201).json({ added: docs.length });
});

/** POST /ai/challenges: gợi ý 3 thử thách mới */
aiRoutes.post('/challenges', async (req, res) => {
  await useAiQuota(req.coupleId!);
  const { data } = await suggestChallenges(await interestsOf(req.userId!, req.partnerId!), 3);
  const challenges = (data.challenges ?? [])
    .filter((c) => c?.title && c?.description)
    .map((c) => ({
      title: String(c.title).slice(0, 80),
      description: String(c.description).slice(0, 400),
      category: (CHALLENGE_CATEGORIES as readonly string[]).includes(c.category) ? c.category : 'creative',
    }));
  if (!challenges.length) throw new HttpError(502, 'AI chưa nghĩ ra thử thách nào, thử lại nhé');
  res.json({ challenges });
});

const addChallengeSchema = z.object({
  items: z.array(z.object({
    title: z.string().trim().min(3).max(80),
    description: z.string().trim().min(5).max(400),
    category: z.enum(CHALLENGE_CATEGORIES),
    mode: z.enum(['together', 'solo', 'any']).default('any'),
  })).min(1).max(5),
});

/** POST /ai/challenges/add: thêm thử thách vào ngân hàng riêng của cặp */
aiRoutes.post('/challenges/add', async (req, res) => {
  const { items } = parseBody(addChallengeSchema, req);
  const docs = await Challenge.insertMany(items.map((c) => ({ ...c, points: 25, source: 'ai', coupleId: req.coupleId })));
  res.status(201).json({ added: docs.length });
});

/** POST /ai/date-ideas: ý tưởng hẹn hò theo sở thích (thêm vào danh sách muốn làm ở app) */
aiRoutes.post('/date-ideas', async (req, res) => {
  const { city } = parseBody(z.object({ city: z.string().trim().max(60).optional() }), req);
  await useAiQuota(req.coupleId!);
  const { data } = await suggestDateIdeas(await interestsOf(req.userId!, req.partnerId!), city || 'Việt Nam', 4);
  const ideas = (data.ideas ?? []).filter((i) => i?.title).map((i) => ({ title: String(i.title).slice(0, 120), description: String(i.description ?? '').slice(0, 400) }));
  if (!ideas.length) throw new HttpError(502, 'AI chưa nghĩ ra ý tưởng nào, thử lại nhé');
  res.json({ ideas });
});

/** Những điều có thật trong tháng, để AI viết tổng kết không bịa */
async function monthHighlights(coupleId: string, month: string) {
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  const range = { $gte: new Date(`${month}-01T00:00:00+07:00`), $lt: new Date(`${next}-01T00:00:00+07:00`) };
  const cid = new Types.ObjectId(coupleId);
  const [memories, challenges, games, daily, journal, photos, trips, wishes] = await Promise.all([
    Memory.find({ coupleId: cid, date: range }).sort({ date: 1 }).limit(15),
    CoupleChallenge.find({ coupleId: cid, status: 'completed', reviewedAt: range }).limit(15),
    GameSession.find({ coupleId: cid, status: 'finished', updatedAt: range }).limit(10),
    DailyQuestion.countDocuments({ coupleId: cid, revealedAt: range }),
    JournalEntry.find({ coupleId: cid, createdAt: range }).select('title').limit(10),
    Media.countDocuments({ coupleId: cid, inAlbum: true, takenAt: range }),
    Trip.find({ coupleId: cid, startDate: range }).select('title destination'),
    WishlistItem.find({ coupleId: cid, doneAt: range }).select('title'),
  ]);
  const chTitles = await Challenge.find({ _id: { $in: challenges.map((c) => c.challengeId) } }).select('title');
  const out: string[] = [];
  for (const mm of memories) out.push(`Khoảnh khắc "${mm.title}"${mm.place?.name ? ` ở ${mm.place.name}` : ''}`);
  if (chTitles.length) out.push(`Hoàn thành ${challenges.length} thử thách, ví dụ: ${chTitles.slice(0, 4).map((c) => `"${c.title}"`).join(', ')}`);
  if (daily) out.push(`Cùng trả lời ${daily} câu hỏi mỗi ngày`);
  for (const g of games.filter((x) => x.result?.similarityPercent != null).slice(0, 3)) out.push(`Chơi trò chơi và giống nhau ${g.result!.similarityPercent}%`);
  if (journal.length) out.push(`Viết nhật ký: ${journal.map((j) => `"${j.title}"`).join(', ')}`);
  if (photos) out.push(`Đăng ${photos} ảnh/video vào album`);
  for (const t of trips) out.push(`Chuyến đi "${t.title}"${t.destination ? ` tới ${t.destination}` : ''}`);
  if (wishes.length) out.push(`Đã cùng làm: ${wishes.map((w) => `"${w.title}"`).join(', ')}`);
  return out;
}

const monthQuery = z.string().regex(/^\d{4}-\d{2}$/, 'Tháng phải có dạng YYYY-MM');

/** GET /ai/summary?month=2026-12: bài tổng kết đã viết (nếu có) */
aiRoutes.get('/summary', async (req, res) => {
  const month = monthQuery.safeParse(req.query.month);
  if (!month.success) throw new HttpError(400, 'Tháng phải có dạng YYYY-MM');
  const s = await AiSummary.findOne({ coupleId: req.coupleId, month: month.data });
  res.json({ summary: s ? { month: s.month, text: s.text, highlights: s.highlights, createdAt: s.get('createdAt') } : null });
});

/** POST /ai/summary: AI viết (lại) tổng kết tháng từ những kỷ niệm có thật */
aiRoutes.post('/summary', async (req, res) => {
  const { month } = parseBody(z.object({ month: monthQuery }), req);
  if (month > todayKey().slice(0, 7)) throw new HttpError(400, 'Tháng này chưa tới');
  const highlights = await monthHighlights(req.coupleId!, month);
  if (highlights.length < 2) throw new HttpError(409, 'Tháng này hai bạn chưa có đủ kỷ niệm để tổng kết. Thêm vài khoảnh khắc nhé!');
  await useAiQuota(req.coupleId!);
  const [y, m] = month.split('-');
  const { text } = await summarizeMonth(`${Number(m)}/${y}`, highlights);
  const s = await AiSummary.findOneAndUpdate(
    { coupleId: req.coupleId, month },
    { $set: { text, highlights } },
    { upsert: true, returnDocument: 'after' },
  );
  res.json({ summary: { month, text: s!.text, highlights, createdAt: s!.get('updatedAt') } });
});
