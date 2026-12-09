/**
 * Trò chơi lần lượt (giai đoạn 5): mỗi người chơi lúc rảnh, khi cả hai xong thì có kết quả.
 *
 * Luật:
 * - Trước khi mình nộp, không thấy câu trả lời của người kia.
 * - Mỗi người nộp một lần, không sửa được.
 * - Mỗi loại trò chỉ có một ván đang chờ: mở lại thì tiếp tục ván cũ.
 */
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { DailyQuestion, GameSession, GAME_TYPES, Question, User } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { formatDayVi } from '../utils/day.js';
import { logActivity, notify } from '../services/activity.js';
import { awardPoints } from '../services/points.js';
import { trackQuest } from '../services/quests.js';
import { guessQuestions, similarityQuiz, situations, thisOrThat, trueFalse, wheelPrompts } from '../seed/games.js';

export const gameRoutes = Router();
gameRoutes.use(requireAuth, requireCouple);

type GameType = (typeof GAME_TYPES)[number];
type SessionDoc = InstanceType<typeof GameSession>;

export const GAME_CATALOG: Record<GameType, { title: string; description: string; emoji: string; mode: 'guess' | 'similar' | 'open' | 'memory' }> = {
  guess_answer: { title: 'Đoán câu trả lời', description: 'Trả lời về mình, đoán câu trả lời của người ấy', emoji: '🔮', mode: 'guess' },
  who_knows_better: { title: 'Ai hiểu ai hơn', description: '10 câu, ai đoán đúng nhiều hơn thì thắng', emoji: '🏆', mode: 'guess' },
  this_or_that: { title: 'Chọn một trong hai', description: 'Biển hay núi? Xem hai bạn chọn giống nhau bao nhiêu', emoji: '⚖️', mode: 'similar' },
  true_false: { title: 'Đúng hay sai', description: 'Mỗi người tự nhận đúng/sai về mình', emoji: '✅', mode: 'similar' },
  similarity_quiz: { title: 'Trắc nghiệm tương đồng', description: 'Hai bạn giống nhau bao nhiêu phần trăm?', emoji: '💞', mode: 'similar' },
  love_wheel: { title: 'Vòng quay câu hỏi', description: 'Quay vòng, cùng trả lời một câu hỏi mở', emoji: '🎡', mode: 'open' },
  situation: { title: 'Câu hỏi tình huống', description: 'Gặp chuyện này, bạn sẽ làm gì?', emoji: '🎭', mode: 'similar' },
  memory_test: { title: 'Thử thách ghi nhớ', description: 'Người ấy đã trả lời gì cho câu hỏi mỗi ngày?', emoji: '🧠', mode: 'memory' },
};

const GAME_POINTS = 10;

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Tạo bộ câu hỏi cho một ván */
async function buildItems(type: GameType, coupleId: string, userId: string, partnerId: string) {
  const [me, partner] = await Promise.all([User.findById(userId).select('displayName'), User.findById(partnerId).select('displayName')]);
  const name = (id: string) => (id === userId ? me?.displayName : partner?.displayName) ?? 'người ấy';

  switch (type) {
    case 'guess_answer':
    case 'who_knows_better': {
      const n = type === 'guess_answer' ? 3 : 5;
      const qs = shuffle(guessQuestions).slice(0, n * 2);
      return qs.map((q, i) => {
        const about = i % 2 === 0 ? userId : partnerId;
        return { prompt: q.prompt.replace('{name}', name(about)), options: q.options, aboutUserId: new Types.ObjectId(about) };
      });
    }
    case 'this_or_that':
      return shuffle(thisOrThat).slice(0, 10).map(([a, b]) => ({ prompt: `${a} hay ${b}?`, options: [a, b] }));
    case 'true_false':
      return shuffle(trueFalse).slice(0, 10).map((t) => ({ prompt: t, options: ['Đúng', 'Sai'] }));
    case 'similarity_quiz':
      return shuffle(similarityQuiz).slice(0, 10).map((q) => ({ prompt: q.prompt, options: q.options }));
    case 'situation':
      return shuffle(situations).slice(0, 6).map((q) => ({ prompt: q.prompt, options: q.options }));
    case 'love_wheel':
      return []; // tạo riêng kèm vòng quay
    case 'memory_test': {
      // Lấy câu trả lời thật trong lịch sử câu hỏi mỗi ngày của từng người
      const history = await DailyQuestion.find({ coupleId, revealedAt: { $ne: null } }).sort({ day: -1 }).limit(60);
      const questions = await Question.find({ _id: { $in: history.map((h) => h.questionId) } }).select('text');
      const qText = new Map(questions.map((q) => [String(q._id), q.text]));
      const items = [];
      for (const about of [partnerId, userId]) {
        const mine = history
          .map((h) => ({ day: h.day, q: qText.get(String(h.questionId)), a: h.answers.find((x) => String(x.userId) === about)?.text }))
          .filter((x): x is { day: string; q: string; a: string } => Boolean(x.q && x.a));
        if (mine.length < 2) throw new HttpError(409, 'Cần ít nhất 2 ngày cả hai cùng trả lời câu hỏi mỗi ngày mới chơi được trò này');
        for (const pick of shuffle(mine).slice(0, 3)) {
          const others = shuffle(mine.filter((x) => x.a !== pick.a)).slice(0, 3).map((x) => x.a);
          const options = shuffle([pick.a, ...others]).map((o) => o.slice(0, 140));
          items.push({
            prompt: `Ngày ${formatDayVi(pick.day)}, với câu "${pick.q}", ${name(about)} đã trả lời gì?`,
            options,
            aboutUserId: new Types.ObjectId(about),
            correct: options.indexOf(pick.a.slice(0, 140)),
          });
        }
      }
      return items;
    }
  }
}

/** Câu này người chơi có phải trả lời không (thử thách ghi nhớ: chỉ trả lời câu về người kia) */
function applies(s: SessionDoc, item: SessionDoc['items'][number], userId: string) {
  return !(s.type === 'memory_test' && String(item.aboutUserId) === userId);
}

/** Tính kết quả khi cả hai xong */
function computeResult(s: SessionDoc) {
  const mode = GAME_CATALOG[s.type as GameType].mode;
  const [p1, p2] = s.players;
  if (mode === 'similar') {
    const same = s.items.filter((_, i) => p1.answers[i] !== null && p1.answers[i] === p2.answers[i]).length;
    return { similarityPercent: s.items.length ? Math.round((same / s.items.length) * 100) : 0, scores: [] };
  }
  if (mode === 'guess' || mode === 'memory') {
    const scores = s.players.map((p) => {
      const other = s.players.find((x) => String(x.userId) !== String(p.userId))!;
      let correct = 0;
      s.items.forEach((item, i) => {
        if (String(item.aboutUserId) === String(p.userId)) return; // câu về chính mình
        const truth = mode === 'memory' ? item.correct : other.answers[i];
        if (truth !== undefined && truth !== null && p.answers[i] === truth) correct++;
      });
      return { userId: p.userId, correct };
    });
    return { similarityPercent: undefined, scores };
  }
  return { similarityPercent: undefined, scores: [] };
}

/** Gói một ván để gửi về app */
function view(s: SessionDoc, userId: string) {
  const me = s.players.find((p) => String(p.userId) === userId);
  const partner = s.players.find((p) => String(p.userId) !== userId);
  const finished = s.status === 'finished';
  const catalog = GAME_CATALOG[s.type as GameType];
  return {
    id: String(s._id),
    type: s.type,
    title: catalog.title,
    emoji: catalog.emoji,
    mode: catalog.mode,
    status: s.status,
    startedByMe: String(s.startedBy) === userId,
    items: s.items.map((it, i) => ({
      prompt: it.prompt,
      options: it.options?.length ? it.options : null,
      about: it.aboutUserId ? (String(it.aboutUserId) === userId ? 'me' : 'partner') : null,
      applies: applies(s, it, userId),
      // Chỉ lộ đáp án/câu trả lời của người kia khi ván đã xong
      ...(finished
        ? {
            myAnswer: me?.answers[i] ?? null,
            partnerAnswer: partner?.answers[i] ?? null,
            correct: s.type === 'memory_test' ? it.correct ?? null : null,
          }
        : {}),
    })),
    wheel: s.wheel?.length ? { labels: s.wheel, index: s.wheelIndex ?? 0 } : null,
    myDone: Boolean(me?.finishedAt),
    partnerDone: Boolean(partner?.finishedAt),
    myTurn: !me?.finishedAt && !finished,
    result: finished
      ? {
          similarityPercent: s.result?.similarityPercent ?? null,
          myScore: s.result?.scores?.find((x) => String(x.userId) === userId)?.correct ?? null,
          partnerScore: s.result?.scores?.find((x) => String(x.userId) !== userId)?.correct ?? null,
          outOf: s.items.filter((it) => it.aboutUserId && String(it.aboutUserId) !== userId).length || null,
        }
      : null,
    pointsAwarded: s.pointsAwarded,
    createdAt: s.get('createdAt') as Date,
    updatedAt: s.get('updatedAt') as Date,
  };
}

/** GET /games: danh sách trò, ván đang chờ, lịch sử gần đây */
gameRoutes.get('/', async (req, res) => {
  const [waiting, history] = await Promise.all([
    GameSession.find({ coupleId: req.coupleId, status: 'waiting' }).sort({ updatedAt: -1 }),
    GameSession.find({ coupleId: req.coupleId, status: 'finished' }).sort({ updatedAt: -1 }).limit(20),
  ]);
  res.json({
    catalog: GAME_TYPES.map((t) => ({ type: t, ...GAME_CATALOG[t] })),
    waiting: waiting.map((s) => view(s, req.userId!)),
    history: history.map((s) => view(s, req.userId!)),
  });
});

const startSchema = z.object({ type: z.enum(GAME_TYPES) });

/** POST /games: bắt đầu ván mới (đã có ván chờ cùng loại thì trả về ván đó) */
gameRoutes.post('/', async (req, res) => {
  const { type } = parseBody(startSchema, req);
  const existing = await GameSession.findOne({ coupleId: req.coupleId, type, status: 'waiting' });
  if (existing) {
    res.json({ game: view(existing, req.userId!), resumed: true });
    return;
  }

  let items = await buildItems(type, req.coupleId!, req.userId!, req.partnerId!);
  let wheel: string[] | undefined;
  let wheelIndex: number | undefined;
  if (type === 'love_wheel') {
    wheel = shuffle(wheelPrompts).slice(0, 8);
    wheelIndex = randomInt(wheel.length);
    items = [{ prompt: wheel[wheelIndex], options: [] }];
  }
  const s = await GameSession.create({
    coupleId: req.coupleId, type, startedBy: req.userId, items, wheel, wheelIndex,
    players: [{ userId: req.userId, answers: [] }, { userId: req.partnerId, answers: [] }],
  });
  res.status(201).json({ game: view(s, req.userId!), resumed: false });
});

async function findGame(id: string, coupleId: string) {
  const s = await GameSession.findOne({ _id: id, coupleId }).catch(() => null);
  if (!s) throw new HttpError(404, 'Không tìm thấy ván chơi');
  return s;
}

/** GET /games/:id */
gameRoutes.get('/:id', async (req, res) => {
  res.json({ game: view(await findGame(String(req.params.id), req.coupleId!), req.userId!) });
});

const answerSchema = z.object({
  answers: z.array(z.union([z.number().int().min(0), z.string().trim().max(500), z.null()])).max(20),
});

/** POST /games/:id/answers: nộp toàn bộ câu trả lời của mình (một lần) */
gameRoutes.post('/:id/answers', async (req, res) => {
  const { answers } = parseBody(answerSchema, req);
  const s = await findGame(String(req.params.id), req.coupleId!);
  if (s.status === 'finished') throw new HttpError(409, 'Ván này đã kết thúc');
  if (answers.length !== s.items.length) throw new HttpError(400, 'Hãy trả lời đủ tất cả các câu');

  const clean = s.items.map((it, i) => {
    const a = answers[i];
    if (!applies(s, it, req.userId!)) return null;
    if (it.options?.length) {
      if (typeof a !== 'number' || a >= it.options.length) throw new HttpError(400, `Câu ${i + 1} chưa chọn đáp án`);
      return a;
    }
    if (typeof a !== 'string' || !a) throw new HttpError(400, `Câu ${i + 1} chưa có câu trả lời`);
    return a;
  });

  const me = new Types.ObjectId(req.userId);
  const updated = await GameSession.findOneAndUpdate(
    { _id: s._id, status: 'waiting', players: { $elemMatch: { userId: me, finishedAt: null } } },
    { $set: { 'players.$.answers': clean, 'players.$.finishedAt': new Date() } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(409, 'Bạn đã nộp câu trả lời cho ván này rồi');
  await trackQuest(req.userId!, req.coupleId!, 'play_game');

  const title = GAME_CATALOG[s.type as GameType].title;
  const bothDone = updated.players.every((p) => p.finishedAt);
  if (!bothDone) {
    notify(req.partnerId!, 'games', `Đến lượt bạn: ${title} 🎮`, 'Người ấy đã chơi xong phần của mình. Chơi để xem kết quả nhé!', { screen: 'game', id: String(s._id) });
    res.json({ game: view(updated, req.userId!) });
    return;
  }

  // Cả hai xong: tính kết quả, chỉ một yêu cầu được ghi
  const result = computeResult(updated);
  const bonus = (result.similarityPercent ?? 0) >= 80 ? 10 : 0;
  const finished = await GameSession.findOneAndUpdate(
    { _id: s._id, status: 'waiting' },
    { $set: { status: 'finished', result, pointsAwarded: GAME_POINTS + bonus } },
    { returnDocument: 'after' },
  );
  if (finished) {
    await awardPoints({ coupleId: req.coupleId!, amount: GAME_POINTS + bonus, reason: 'game', refId: finished._id });
    const summary = result.similarityPercent !== undefined ? ` (giống nhau ${result.similarityPercent}%)` : '';
    await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'finished_game', refId: finished._id, summary: `đã cùng bạn chơi xong "${title}"${summary}` });
    notify(req.partnerId!, 'games', `Có kết quả: ${title} 🎉`, `Cả hai đã chơi xong${summary}. Vào xem nhé!`, { screen: 'game', id: String(s._id) });
  }
  res.json({ game: view(finished ?? (await findGame(String(s._id), req.coupleId!)), req.userId!) });
});

/** DELETE /games/:id: huỷ ván đang chờ (chỉ người bắt đầu, khi người kia chưa chơi) */
gameRoutes.delete('/:id', async (req, res) => {
  const s = await findGame(String(req.params.id), req.coupleId!);
  if (String(s.startedBy) !== req.userId) throw new HttpError(403, 'Chỉ người bắt đầu mới huỷ được ván này');
  if (s.status !== 'waiting' || s.players.some((p) => String(p.userId) !== req.userId && p.finishedAt)) {
    throw new HttpError(409, 'Người ấy đã chơi rồi, không huỷ được nữa');
  }
  await s.deleteOne();
  res.json({ ok: true });
});
