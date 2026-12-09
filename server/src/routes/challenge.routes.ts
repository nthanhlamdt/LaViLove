/**
 * Thử thách & điểm (giai đoạn 3 của plan.md).
 *
 * Luật (mục 5):
 * - Hoàn thành thử thách BẮT BUỘC nộp ảnh.
 * - Chỉ người còn lại được duyệt: không tự duyệt bài của mình.
 * - "Chưa đạt" thì kèm lời nhắn, nộp lại được.
 * - Duyệt xong thì cộng điểm cho cặp đôi, có thể lên cấp và mở huy hiệu.
 */
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import {
  Challenge, ChallengeSeries, CoupleBadge, CoupleChallenge, Couple, Media, PointLog,
} from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { todayKey } from '../utils/day.js';
import { env } from '../config/env.js';
import { logActivity, notify } from '../services/activity.js';
import { awardPoints, levelInfo } from '../services/points.js';
import { seedBadges } from '../seed/challenges.js';
import { streakView, trackQuest } from '../services/quests.js';

export const challengeRoutes = Router();
challengeRoutes.use(requireAuth, requireCouple);

type CoupleChallengeDoc = InstanceType<typeof CoupleChallenge>;
type ChallengeDoc = InstanceType<typeof Challenge>;
type MediaDoc = InstanceType<typeof Media>;

const DAY = 86_400_000;
function dayNumber(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
function addDays(key: string, n: number) {
  return new Date((dayNumber(key) + n) * DAY).toISOString().slice(0, 10);
}

/** Gói một thử thách của cặp để gửi về app */
function view(cc: CoupleChallengeDoc, challenge: ChallengeDoc | null, media: Map<string, MediaDoc>, userId: string) {
  const kind = (cc.kind ?? 'couple') as 'couple' | 'together' | 'personal';
  const submittedByMe = cc.submittedBy ? String(cc.submittedBy) === userId : false;
  const proof = cc.proofMediaId ? media.get(String(cc.proofMediaId)) ?? null : null;
  const assignee = cc.assignee ? String(cc.assignee) : null;
  const photo = (m: MediaDoc | null | undefined) => (m ? { id: String(m._id), url: m.url, width: m.width ?? null, height: m.height ?? null } : null);
  const myPart = (cc.parts ?? []).find((p) => String(p.userId) === userId);
  const partnerPart = (cc.parts ?? []).find((p) => String(p.userId) !== userId);
  const open = cc.status === 'in_progress' || cc.status === 'rejected';

  let canSubmit = open;
  let canReview = cc.status === 'pending_review' && !submittedByMe;
  if (kind === 'personal') {
    canSubmit = open && assignee === userId;
    canReview = cc.status === 'pending_review' && assignee !== userId;
  } else if (kind === 'together') {
    canSubmit = cc.status === 'in_progress';
    canReview = false;
  }

  return {
    id: String(cc._id),
    kind,
    day: cc.day ?? null,
    seriesId: cc.seriesId ? String(cc.seriesId) : null,
    seriesStep: cc.seriesStep ?? null,
    status: cc.status,
    assignee,
    mine: kind === 'personal' ? assignee === userId : true,
    challenge: challenge
      ? { id: String(challenge._id), title: challenge.title, description: challenge.description, category: challenge.category, points: challenge.points }
      : { id: String(cc.challengeId), title: '(Thử thách đã bị xoá)', description: '', category: 'care', points: 0 },
    proof: photo(proof),
    // Thử thách chung: phần của mỗi người. Ảnh của người kia chỉ lộ ra khi mình đã nộp phần mình (như câu hỏi mỗi ngày)
    parts: kind === 'together'
      ? {
          mine: myPart ? { photo: photo(media.get(String(myPart.mediaId))), note: myPart.note ?? null, at: myPart.at } : null,
          partnerDone: Boolean(partnerPart),
          partner: partnerPart && myPart ? { photo: photo(media.get(String(partnerPart.mediaId))), note: partnerPart.note ?? null, at: partnerPart.at } : null,
        }
      : null,
    submittedBy: cc.submittedBy ? String(cc.submittedBy) : null,
    submittedByMe,
    submittedAt: cc.submittedAt ?? null,
    reviewedAt: cc.reviewedAt ?? null,
    reviewNote: cc.reviewNote ?? null,
    canSubmit,
    canReview,
  };
}

/** Gói nhiều thử thách một lúc (lấy sẵn thử thách gốc và ảnh nộp) */
async function views(list: CoupleChallengeDoc[], userId: string) {
  const mediaIds = list.flatMap((c) => [c.proofMediaId, ...(c.parts ?? []).map((p) => p.mediaId)]).filter(Boolean);
  const [challenges, media] = await Promise.all([
    Challenge.find({ _id: { $in: list.map((c) => c.challengeId) } }),
    Media.find({ _id: { $in: mediaIds } }),
  ]);
  const ch = new Map(challenges.map((c) => [String(c._id), c]));
  const md = new Map(media.map((m) => [String(m._id), m]));
  return list.map((c) => view(c, ch.get(String(c.challengeId)) ?? null, md, userId));
}

/** Chọn một thử thách cặp đôi chưa làm (ngoài chuỗi), đúng kiểu chung/riêng; hết thì cho lặp lại */
async function pickChallenge(coupleId: Types.ObjectId, modes: string[], exclude: Types.ObjectId[] = []) {
  const used = await CoupleChallenge.distinct('challengeId', { coupleId, seriesId: null });
  const base = { active: true, $or: [{ coupleId: null }, { coupleId }] };
  const tries = [
    { ...base, mode: { $in: modes }, _id: { $nin: [...used, ...exclude] } },
    { ...base, mode: { $in: [...modes, 'any'] }, _id: { $nin: [...used, ...exclude] } },
    { ...base, mode: { $in: [...modes, 'any'] }, _id: { $nin: exclude } },
    base,
  ];
  for (const match of tries) {
    const [c] = await Challenge.aggregate<{ _id: Types.ObjectId }>([{ $match: match }, { $sample: { size: 1 } }]);
    if (c) return c._id;
  }
  throw new HttpError(503, 'Chưa có thử thách nào. Hãy chạy "npm run seed" trên máy chủ.');
}

/** Tạo một thử thách hằng ngày nếu chưa có; hai người mở cùng lúc vẫn ra cùng một bản */
async function ensureDaily(filter: Record<string, unknown>, pick: () => Promise<Types.ObjectId>) {
  const existing = await CoupleChallenge.findOne(filter);
  if (existing) return existing;
  const challengeId = await pick();
  const cc = await CoupleChallenge.findOneAndUpdate(
    filter,
    { $setOnInsert: { ...filter, challengeId, status: 'in_progress' } },
    { upsert: true, returnDocument: 'after' },
  ).catch(async (e: { code?: number }) => {
    if (e.code === 11000) return CoupleChallenge.findOne(filter);
    throw e;
  });
  if (!cc) throw new HttpError(500, 'Không tạo được thử thách hôm nay');
  return cc;
}

/**
 * Thử thách hôm nay của cặp: 1 thử thách CHUNG (cả hai đều phải nộp phần mình)
 * và 1 thử thách RIÊNG cho mỗi người (người kia duyệt).
 */
async function getOrCreateToday(coupleId: string, userId: string, partnerId: string) {
  const day = todayKey();
  const cid = new Types.ObjectId(coupleId);
  const base = { coupleId: cid, day, seriesId: null, seriesStep: null };
  const together = await ensureDaily({ ...base, kind: 'together', assignee: null }, () => pickChallenge(cid, ['together']));
  const mine = await ensureDaily({ ...base, kind: 'personal', assignee: new Types.ObjectId(userId) }, () => pickChallenge(cid, ['solo'], [together.challengeId]));
  const partner = await ensureDaily({ ...base, kind: 'personal', assignee: new Types.ObjectId(partnerId) }, () => pickChallenge(cid, ['solo'], [together.challengeId, mine.challengeId]));
  return { together, mine, partner };
}

/** GET /challenges/today: thử thách chung, thử thách riêng của mình và của người ấy, bài chờ mình duyệt, điểm, chuỗi */
challengeRoutes.get('/today', async (req, res) => {
  const [today, toReview, couple] = await Promise.all([
    getOrCreateToday(req.coupleId!, req.userId!, req.partnerId!),
    CoupleChallenge.find({ coupleId: req.coupleId, status: 'pending_review', submittedBy: req.partnerId }).sort({ submittedAt: 1 }),
    Couple.findById(req.coupleId).select('points streak'),
  ]);
  const [together, mine, partner] = await views([today.together, today.mine, today.partner], req.userId!);
  const shown = new Set([together.id, mine.id, partner.id]);
  res.json({
    together,
    mine,
    partner,
    toReview: (await views(toReview, req.userId!)).filter((v) => !shown.has(v.id)),
    level: levelInfo(couple?.points ?? 0),
    streak: streakView(couple?.streak),
  });
});

/* ---------- Chuỗi thử thách 7 / 30 ngày (bước 3.4) ---------- */

/** Bước nào đã mở: bước 1 mở ngày bắt đầu, mỗi ngày sau mở thêm một bước */
function unlockedSteps(startDay: string, length: number) {
  return Math.min(length, Math.max(0, dayNumber(todayKey()) - dayNumber(startDay) + 1));
}

/** Tạo sẵn các bước đã mở mà chưa có trong database */
async function ensureSeriesSteps(coupleId: string, series: InstanceType<typeof ChallengeSeries>) {
  const rows = await CoupleChallenge.find({ coupleId, seriesId: series._id }).sort({ seriesStep: 1 });
  const first = rows.find((r) => r.seriesStep === 1);
  if (!first?.day) return { started: false as const, rows };
  const open = unlockedSteps(first.day, series.lengthDays);
  const have = new Set(rows.map((r) => r.seriesStep));
  const missing = [];
  for (let step = 1; step <= open; step++) {
    if (!have.has(step)) {
      missing.push({ coupleId, seriesId: series._id, seriesStep: step, day: addDays(first.day, step - 1), challengeId: series.challengeIds[step - 1], status: 'in_progress' });
    }
  }
  if (missing.length) {
    await CoupleChallenge.insertMany(missing, { ordered: false }).catch(() => undefined);
    return { started: true as const, startDay: first.day, open, rows: await CoupleChallenge.find({ coupleId, seriesId: series._id }).sort({ seriesStep: 1 }) };
  }
  return { started: true as const, startDay: first.day, open, rows };
}

/** GET /challenges/series: danh sách chuỗi kèm tiến độ của cặp */
challengeRoutes.get('/series', async (req, res) => {
  const list = await ChallengeSeries.find().sort({ lengthDays: 1 });
  const out = [];
  for (const s of list) {
    const st = await ensureSeriesSteps(req.coupleId!, s);
    out.push({
      id: String(s._id),
      title: s.title,
      description: s.description ?? '',
      lengthDays: s.lengthDays,
      bonusPoints: s.bonusPoints,
      started: st.started,
      startDay: st.started ? st.startDay : null,
      unlocked: st.started ? st.open : 0,
      completed: st.rows.filter((r) => r.status === 'completed').length,
    });
  }
  res.json({ series: out });
});

async function findSeries(id: string) {
  const s = await ChallengeSeries.findById(id).catch(() => null);
  if (!s) throw new HttpError(404, 'Không tìm thấy chuỗi thử thách');
  return s;
}

/** POST /challenges/series/:id/start: bắt đầu chuỗi, hôm nay mở bước 1 */
challengeRoutes.post('/series/:id/start', async (req, res) => {
  const s = await findSeries(String(req.params.id));
  const exists = await CoupleChallenge.exists({ coupleId: req.coupleId, seriesId: s._id, seriesStep: 1 });
  if (exists) throw new HttpError(409, 'Hai bạn đã bắt đầu chuỗi này rồi');
  await CoupleChallenge.create({ coupleId: req.coupleId, seriesId: s._id, seriesStep: 1, day: todayKey(), challengeId: s.challengeIds[0], status: 'in_progress' });
  res.status(201).json({ ok: true });
});

/** GET /challenges/series/:id: các bước của chuỗi (bước chưa mở chỉ hiện ngày mở) */
challengeRoutes.get('/series/:id', async (req, res) => {
  const s = await findSeries(String(req.params.id));
  const st = await ensureSeriesSteps(req.coupleId!, s);
  const stepViews = await views(st.rows, req.userId!);
  const byStep = new Map(stepViews.map((v) => [v.seriesStep, v]));
  res.json({
    series: { id: String(s._id), title: s.title, description: s.description ?? '', lengthDays: s.lengthDays, bonusPoints: s.bonusPoints, started: st.started, startDay: st.started ? st.startDay : null },
    steps: Array.from({ length: s.lengthDays }, (_, i) => {
      const step = i + 1;
      return byStep.get(step) ?? { seriesStep: step, locked: true, opensOn: st.started ? addDays(st.startDay, i) : null };
    }),
  });
});

/* ---------- Điểm & huy hiệu (bước 3.3, 3.5) ---------- */

const pageQuery = z.object({ before: z.coerce.date().optional(), limit: z.coerce.number().int().min(1).max(50).default(30) });

/** GET /challenges/points: tổng điểm, cấp độ, lịch sử cộng điểm */
challengeRoutes.get('/points', async (req, res) => {
  const parsed = pageQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, 'Tham số không hợp lệ');
  const { before, limit } = parsed.data;
  const [couple, logs] = await Promise.all([
    Couple.findById(req.coupleId).select('points'),
    PointLog.find({ coupleId: req.coupleId, ...(before ? { createdAt: { $lt: before } } : {}) }).sort({ createdAt: -1 }).limit(limit + 1),
  ]);
  const page = logs.slice(0, limit);
  res.json({
    level: levelInfo(couple?.points ?? 0),
    logs: page.map((l) => ({ id: String(l._id), amount: l.amount, reason: l.reason, userId: l.userId ? String(l.userId) : null, createdAt: l.get('createdAt') as Date })),
    nextBefore: logs.length > limit ? page[page.length - 1].get('createdAt') : null,
  });
});

/** GET /challenges/badges: mọi huy hiệu, cái nào đã mở, và những cái mình chưa xem hiệu ứng */
challengeRoutes.get('/badges', async (req, res) => {
  const owned = await CoupleBadge.find({ coupleId: req.coupleId });
  const byKey = new Map(owned.map((b) => [b.badgeKey, b]));
  res.json({
    badges: seedBadges.map((b) => ({
      key: b.key, title: b.title, description: b.description, emoji: b.emoji,
      unlockedAt: byKey.get(b.key)?.unlockedAt ?? null,
    })),
    unseen: owned.filter((b) => !b.seenBy.some((u) => String(u) === req.userId)).map((b) => b.badgeKey),
  });
});

/** POST /challenges/badges/seen: đã xem hiệu ứng mở huy hiệu */
challengeRoutes.post('/badges/seen', async (req, res) => {
  await CoupleBadge.updateMany({ coupleId: req.coupleId }, { $addToSet: { seenBy: new Types.ObjectId(req.userId) } });
  res.json({ ok: true });
});

/* ---------- Nộp ảnh và duyệt (bước 3.2) ---------- */

async function findMine(id: string, coupleId: string) {
  const cc = await CoupleChallenge.findOne({ _id: id, coupleId }).catch(() => null);
  if (!cc) throw new HttpError(404, 'Không tìm thấy thử thách');
  return cc;
}

const submitSchema = z.object({
  photo: z.object({
    url: z.string().url().startsWith('https://res.cloudinary.com/', 'Ảnh phải tải qua app'),
    publicId: z.string().min(1).max(300),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
  }, 'Thử thách cần nộp ảnh hoàn thành'),
  note: z.string().trim().max(300, 'Lời nhắn tối đa 300 ký tự').optional(),
});

/** POST /challenges/:id/submit: nộp ảnh hoàn thành (lần đầu hoặc nộp lại sau khi "chưa đạt") */
challengeRoutes.post('/:id/submit', async (req, res) => {
  const { photo, note } = parseBody(submitSchema, req);
  // Ảnh phải nằm trong thư mục của chính cặp đôi này trên Cloudinary
  if (!photo.publicId.startsWith(`${env.CLOUDINARY_FOLDER}/couples/${req.coupleId}/`)) {
    throw new HttpError(400, 'Ảnh không thuộc không gian của hai bạn');
  }
  const cc = await findMine(String(req.params.id), req.coupleId!);
  if (cc.seriesId && cc.day && cc.day > todayKey()) throw new HttpError(403, 'Bước này chưa mở');
  if (cc.kind === 'personal' && String(cc.assignee) !== req.userId) {
    throw new HttpError(403, 'Đây là thử thách riêng của người ấy, bạn chỉ được duyệt thôi');
  }

  const media = await Media.create({
    coupleId: req.coupleId, uploadedBy: req.userId, kind: 'image', url: photo.url,
    cloudinaryPublicId: photo.publicId, width: photo.width, height: photo.height, origin: 'challenge', takenAt: new Date(),
    inAlbum: false, // chỉ vào album chung khi thử thách hoàn thành (bước 4.1)
  });

  if (cc.kind === 'together') {
    res.json(await submitTogetherPart(req.coupleId!, req.userId!, req.partnerId!, cc, media, note));
    return;
  }

  const updated = await CoupleChallenge.findOneAndUpdate(
    { _id: cc._id, status: { $in: ['in_progress', 'rejected'] } },
    {
      $set: { status: 'pending_review', proofMediaId: media._id, submittedBy: req.userId, submittedAt: new Date() },
      $unset: { reviewedBy: 1, reviewedAt: 1, reviewNote: 1 },
    },
    { returnDocument: 'after' },
  );
  if (!updated) {
    await media.deleteOne();
    throw new HttpError(409, cc.status === 'completed' ? 'Thử thách này đã hoàn thành rồi' : 'Thử thách đang chờ người ấy duyệt');
  }

  await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'submitted_challenge', refId: updated._id, summary: 'đã nộp ảnh hoàn thành thử thách, chờ bạn duyệt' });
  notify(req.partnerId!, 'challenges', 'Có bài chờ bạn duyệt 📸', 'Người ấy vừa nộp ảnh hoàn thành thử thách. Vào duyệt nhé!', { screen: 'challenges' });
  void trackQuest(req.userId!, req.coupleId!, 'do_challenge');
  const [v] = await views([updated], req.userId!);
  res.json({ challenge: v });
});

/**
 * Thử thách chung: lưu phần của mình (nộp lại thì thay ảnh cũ).
 * Khi cả hai đã nộp → hoàn thành, cộng điểm cho cả cặp, ảnh của cả hai vào album.
 */
async function submitTogetherPart(coupleId: string, userId: string, partnerId: string, cc: CoupleChallengeDoc, media: MediaDoc, note?: string) {
  const me = new Types.ObjectId(userId);
  const old = (cc.parts ?? []).find((p) => String(p.userId) === userId);
  await CoupleChallenge.updateOne({ _id: cc._id, status: 'in_progress' }, { $pull: { parts: { userId: me } } });
  const updated = await CoupleChallenge.findOneAndUpdate(
    { _id: cc._id, status: 'in_progress', 'parts.userId': { $ne: me } },
    { $push: { parts: { userId: me, mediaId: media._id, note: note || old?.note || undefined, at: new Date() } } },
    { returnDocument: 'after' },
  );
  if (!updated) {
    await media.deleteOne();
    throw new HttpError(409, 'Thử thách chung này đã hoàn thành rồi');
  }
  if (old) await Media.deleteOne({ _id: old.mediaId, inAlbum: false });
  void trackQuest(userId, coupleId, 'do_challenge');

  let reward: Awaited<ReturnType<typeof awardPoints>> | null = null;
  const bothDone = updated.parts.length >= 2;
  const finished = bothDone
    ? await CoupleChallenge.findOneAndUpdate(
        { _id: cc._id, status: 'in_progress' },
        { $set: { status: 'completed', reviewedAt: new Date(), proofMediaId: updated.parts[0].mediaId } },
        { returnDocument: 'after' },
      )
    : null;

  if (finished) {
    await Media.updateMany({ _id: { $in: finished.parts.map((p) => p.mediaId) } }, { $set: { inAlbum: true } });
    const challenge = await Challenge.findById(finished.challengeId);
    const points = challenge?.points ?? 30;
    reward = await awardPoints({ coupleId, amount: points, reason: 'challenge', refId: finished._id });
    await logActivity({ coupleId, actorId: userId, type: 'approved_challenge', refId: finished._id, summary: `đã cùng người ấy hoàn thành thử thách chung "${challenge?.title ?? ''}" 🧩` });
    notify(partnerId, 'challenges', 'Thử thách chung hoàn thành 🧩', `Cả hai đã xong! +${points} điểm. Vào xem phần của người ấy nhé`, { screen: 'challenges' });
  } else {
    await logActivity({ coupleId, actorId: userId, type: 'submitted_challenge', refId: updated._id, summary: 'đã làm xong phần của mình trong thử thách chung, chờ bạn đó!' });
    notify(partnerId, 'challenges', 'Đến lượt bạn rồi 🧩', 'Người ấy đã nộp phần của mình trong thử thách chung. Thiếu bạn là chưa xong đâu!', { screen: 'challenges' });
  }

  const [v] = await views([finished ?? updated], userId);
  const couple = await Couple.findById(coupleId).select('points');
  return {
    challenge: v,
    level: levelInfo(couple?.points ?? 0),
    levelUp: reward?.levelUp ?? null,
    newBadges: (reward?.badges ?? []).map((b) => ({ key: b.key, title: b.title, emoji: b.emoji, description: b.description })),
  };
}

const reviewSchema = z.object({
  approve: z.boolean('Hãy chọn Duyệt hoặc Chưa đạt'),
  note: z.string().trim().max(300, 'Lời nhắn tối đa 300 ký tự').optional(),
});

/** POST /challenges/:id/review: người còn lại duyệt hoặc chọn "chưa đạt" */
challengeRoutes.post('/:id/review', async (req, res) => {
  const { approve, note } = parseBody(reviewSchema, req);
  if (!approve && !note) throw new HttpError(400, 'Hãy để lại lời nhắn để người ấy biết cần làm gì thêm nhé');
  const cc = await findMine(String(req.params.id), req.coupleId!);
  if (cc.status !== 'pending_review') throw new HttpError(409, 'Thử thách này không ở trạng thái chờ duyệt');
  if (String(cc.submittedBy) === req.userId) throw new HttpError(403, 'Bạn không thể tự duyệt bài của mình');
  if (cc.kind === 'personal' && String(cc.assignee) === req.userId) throw new HttpError(403, 'Bạn không thể tự duyệt bài của mình');

  const updated = await CoupleChallenge.findOneAndUpdate(
    { _id: cc._id, status: 'pending_review', submittedBy: { $ne: new Types.ObjectId(req.userId) } },
    { $set: { status: approve ? 'completed' : 'rejected', reviewedBy: req.userId, reviewedAt: new Date(), reviewNote: approve ? note || null : note } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(409, 'Thử thách vừa được cập nhật, tải lại nhé');

  const submitter = String(updated.submittedBy);
  let reward: Awaited<ReturnType<typeof awardPoints>> | null = null;
  let seriesBonus: number | null = null;

  if (approve) {
    // Ảnh thử thách đã duyệt tự vào album chung (bước 4.1)
    if (updated.proofMediaId) await Media.updateOne({ _id: updated.proofMediaId }, { $set: { inAlbum: true } });
    const challenge = await Challenge.findById(updated.challengeId);
    await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'approved_challenge', refId: updated._id, summary: `đã duyệt thử thách "${challenge?.title ?? ''}" 💖` });
    reward = await awardPoints({ coupleId: req.coupleId!, userId: submitter, amount: challenge?.points ?? 20, reason: 'challenge', refId: updated._id });

    // Hoàn thành cả chuỗi thì thưởng thêm (mỗi chuỗi một lần)
    if (updated.seriesId) {
      const series = await ChallengeSeries.findById(updated.seriesId);
      const done = await CoupleChallenge.countDocuments({ coupleId: req.coupleId, seriesId: updated.seriesId, status: 'completed' });
      const already = await PointLog.exists({ coupleId: req.coupleId, reason: 'series_bonus', refId: updated.seriesId });
      if (series && done >= series.lengthDays && !already) {
        const bonus = await awardPoints({ coupleId: req.coupleId!, amount: series.bonusPoints, reason: 'series_bonus', refId: series._id });
        seriesBonus = series.bonusPoints;
        reward = { levelUp: bonus.levelUp ?? reward.levelUp, badges: [...reward.badges, ...bonus.badges] };
      }
    }
    notify(submitter, 'challenges', 'Thử thách hoàn thành 💖', `Người ấy đã duyệt! +${challenge?.points ?? 20} điểm`, { screen: 'challenges' });
  } else {
    notify(submitter, 'challenges', 'Chưa đạt rồi 🥺', note ?? 'Người ấy muốn bạn làm lại thử thách', { screen: 'challenges' });
  }

  const [v] = await views([updated], req.userId!);
  const couple = await Couple.findById(req.coupleId).select('points');
  res.json({
    challenge: v,
    level: levelInfo(couple?.points ?? 0),
    levelUp: reward?.levelUp ?? null,
    seriesBonus,
    newBadges: (reward?.badges ?? []).map((b) => ({ key: b.key, title: b.title, emoji: b.emoji, description: b.description })),
  });
});
