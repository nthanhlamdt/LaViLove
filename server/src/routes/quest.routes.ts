/**
 * Nhiệm vụ hằng ngày trong app + chuỗi đồng lòng + nút "Nhắc người ấy".
 */
import { Router } from 'express';
import { Couple, CoupleChallenge, QuestBoard } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError } from '../utils/http.js';
import { todayKey } from '../utils/day.js';
import { notify } from '../services/activity.js';
import { boardView, getBoard, streakView, QUEST_POINTS, TEAMWORK_POINTS, STREAK_BONUS } from '../services/quests.js';

export const questRoutes = Router();
questRoutes.use(requireAuth, requireCouple);

const NUDGE_EVERY_MS = 3 * 60 * 60 * 1000; // mỗi người nhắc tối đa 1 lần / 3 giờ

/** GET /quests/today: nhiệm vụ của mình, tiến độ của người ấy (chỉ số lượng), chuỗi đồng lòng */
questRoutes.get('/today', async (req, res) => {
  const [mine, partner, couple] = await Promise.all([
    getBoard(req.userId!, req.coupleId!),
    getBoard(req.partnerId!, req.coupleId!),
    Couple.findById(req.coupleId).select('streak'),
  ]);
  const p = boardView(partner);
  res.json({
    mine: boardView(mine),
    // Người ấy: chỉ hiện đã xong mấy việc, không hiện chi tiết
    partner: { doneCount: p.doneCount, total: p.total, allDone: p.allDone },
    streak: streakView(couple?.streak),
    rewards: { quest: QUEST_POINTS, teamwork: TEAMWORK_POINTS, streakBonus: STREAK_BONUS },
    canNudge: !p.allDone && (!mine.nudgedAt || Date.now() - mine.nudgedAt.getTime() > NUDGE_EVERY_MS),
  });
});

/** POST /quests/nudge: nhắc người ấy làm nhiệm vụ / thử thách (giới hạn để không làm phiền) */
questRoutes.post('/nudge', async (req, res) => {
  const day = todayKey();
  const [mine, partner] = await Promise.all([getBoard(req.userId!, req.coupleId!, day), getBoard(req.partnerId!, req.coupleId!, day)]);
  if (partner.allDoneAt) throw new HttpError(409, 'Người ấy đã xong hết nhiệm vụ hôm nay rồi 💖');
  const since = new Date(Date.now() - NUDGE_EVERY_MS);
  const ok = await QuestBoard.updateOne(
    { _id: mine._id, $or: [{ nudgedAt: null }, { nudgedAt: { $lt: since } }] },
    { $set: { nudgedAt: new Date() } },
  );
  if (!ok.modifiedCount) throw new HttpError(429, 'Bạn vừa nhắc rồi, để người ấy thở chút nhé 😆');

  const left = partner.quests.filter((q) => !q.doneAt).length;
  const pendingTogether = await CoupleChallenge.exists({ coupleId: req.coupleId, day, kind: 'together', status: 'in_progress', 'parts.userId': req.userId, 'parts.1': { $exists: false } });
  const body = pendingTogether
    ? 'Thử thách chung đang chờ phần của bạn đó! Làm cùng nhau cho trọn nha 🧩'
    : `Bạn còn ${left} nhiệm vụ hôm nay. Xong hết để giữ chuỗi đồng lòng nhé 🔥`;
  notify(req.partnerId!, 'challenges', 'Người ấy đang chờ bạn 💪', body, { screen: 'challenges' });
  res.json({ ok: true });
});
