/**
 * Nhiệm vụ trong app + chuỗi "đồng lòng".
 *
 * - Mỗi người mỗi ngày nhận 3 nhiệm vụ nhỏ (khác nhau giữa hai người), làm xong được +5 điểm/nhiệm vụ.
 * - Một ngày chỉ được tính vào chuỗi đồng lòng khi CẢ HAI cùng xong hết nhiệm vụ của mình:
 *   một người lười là cả hai mất chuỗi, nên hai bạn phải nhắc nhau.
 * - Cả hai cùng xong trong ngày: +20 điểm "đồng đội"; chuỗi 3/7/14/30 ngày có thưởng thêm.
 */
import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { Couple, QuestBoard } from '../models/index.js';
import { todayKey } from '../utils/day.js';
import { awardPoints } from './points.js';
import { notify } from './activity.js';

export const QUESTS = {
  answer_daily: { title: 'Trả lời câu hỏi hôm nay', emoji: '💬', screen: 'today', target: 1 },
  send_message: { title: 'Gửi một lời yêu thương', emoji: '💌', screen: 'messages', target: 1 },
  set_mood: { title: 'Chia sẻ tâm trạng hôm nay', emoji: '🌤️', screen: 'mood', target: 1 },
  upload_media: { title: 'Đăng 1 ảnh vào album chung', emoji: '🖼️', screen: 'memories', target: 1 },
  react_media: { title: 'Thả tim hoặc bình luận 2 ảnh', emoji: '❤️', screen: 'memories', target: 2 },
  add_memory: { title: 'Thêm một khoảnh khắc', emoji: '📍', screen: 'memory-edit', target: 1 },
  write_journal: { title: 'Viết vài dòng nhật ký', emoji: '📖', screen: 'journal', target: 1 },
  play_game: { title: 'Chơi xong một ván trò chơi', emoji: '🎮', screen: 'play', target: 1 },
  water_garden: { title: 'Tưới cây trong vườn tình yêu', emoji: '🌱', screen: 'garden', target: 1 },
  open_gift: { title: 'Mở hộp quà mỗi ngày', emoji: '🎁', screen: 'garden', target: 1 },
  add_wish: { title: 'Thêm 1 điều muốn làm cùng nhau', emoji: '📝', screen: 'plans', target: 1 },
  send_hug: { title: 'Gửi một cái ôm ảo', emoji: '🤗', screen: 'garden', target: 1 },
  do_challenge: { title: 'Nộp ảnh một thử thách', emoji: '📸', screen: 'challenges', target: 1 },
} as const;

export type QuestKey = keyof typeof QUESTS;
const POOL = (Object.keys(QUESTS) as QuestKey[]).filter((k) => k !== 'answer_daily');

export const QUEST_POINTS = 5;
export const TEAMWORK_POINTS = 20;
/** Thưởng khi chuỗi đồng lòng đạt mốc */
export const STREAK_BONUS: Record<number, number> = { 3: 30, 7: 80, 14: 150, 30: 400 };

/** Chọn 3 nhiệm vụ cố định cho một người trong một ngày (luôn có "trả lời câu hỏi hôm nay") */
export function pickQuests(userId: string, day: string): QuestKey[] {
  const seed = createHash('sha256').update(`${userId}:${day}`).digest();
  const pool = [...POOL];
  const picked: QuestKey[] = ['answer_daily'];
  for (let i = 0; picked.length < 3; i++) {
    const idx = seed[i] % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

/** Bảng nhiệm vụ hôm nay của một người (tạo nếu chưa có) */
export async function getBoard(userId: string, coupleId: string, day = todayKey()) {
  const found = await QuestBoard.findOne({ userId, day });
  if (found) return found;
  const quests = pickQuests(userId, day).map((key) => ({ key, target: QUESTS[key].target, progress: 0 }));
  try {
    return await QuestBoard.create({ coupleId, userId, day, quests });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return (await QuestBoard.findOne({ userId, day }))!;
    throw e;
  }
}

function yesterdayOf(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Chuỗi hiện tại: nếu hôm qua và hôm nay đều không đồng lòng thì chuỗi đã đứt */
export function streakView(streak: { current?: number | null; best?: number | null; lastDay?: string | null } | null | undefined) {
  const today = todayKey();
  const last = streak?.lastDay ?? null;
  const alive = last === today || last === yesterdayOf(today);
  return {
    current: alive ? streak?.current ?? 0 : 0,
    best: streak?.best ?? 0,
    doneToday: last === today,
    // Hôm nay chưa xong mà chuỗi đang có → sắp mất chuỗi nếu không làm
    atRisk: alive && last !== today && (streak?.current ?? 0) > 0,
  };
}

/**
 * Ghi nhận một việc vừa làm. Gọi ở các route sau khi việc chính đã thành công.
 * Không bao giờ ném lỗi ra ngoài (nhiệm vụ là phần thưởng, không được làm hỏng việc chính).
 */
export async function trackQuest(userId: string, coupleId: string, key: QuestKey) {
  try {
    const day = todayKey();
    const board = await getBoard(userId, coupleId, day);
    const q = board.quests.find((x) => x.key === key);
    if (!q || q.doneAt) return;

    // Tăng tiến độ có điều kiện để hai yêu cầu cùng lúc không cộng trùng
    const done = q.progress + 1 >= q.target;
    const updated = await QuestBoard.findOneAndUpdate(
      { _id: board._id, quests: { $elemMatch: { key, doneAt: null, progress: q.progress } } },
      { $inc: { 'quests.$.progress': 1 }, ...(done ? { $set: { 'quests.$.doneAt': new Date() } } : {}) },
      { returnDocument: 'after' },
    );
    if (!updated || !done) return;

    await awardPoints({ coupleId, userId, amount: QUEST_POINTS, reason: 'quest', refId: updated._id });
    if (updated.quests.every((x) => x.doneAt)) await onBoardDone(updated, coupleId, userId, day);
  } catch (e) {
    console.warn('⚠️  Ghi nhiệm vụ lỗi:', (e as Error).message);
  }
}

async function onBoardDone(board: InstanceType<typeof QuestBoard>, coupleId: string, userId: string, day: string) {
  const first = await QuestBoard.updateOne({ _id: board._id, allDoneAt: null }, { $set: { allDoneAt: new Date() } });
  if (!first.modifiedCount) return;

  const couple = await Couple.findById(coupleId).select('members streak');
  if (!couple) return;
  const partnerId = String(couple.members.find((m) => String(m) !== userId));
  const partnerBoard = await getBoard(partnerId, coupleId, day);
  if (!partnerBoard.allDoneAt) {
    notify(partnerId, 'challenges', 'Người ấy đã xong nhiệm vụ hôm nay 💪', 'Chỉ còn bạn thôi! Xong hết để giữ chuỗi đồng lòng nhé 🔥', { screen: 'challenges' });
    return;
  }

  // Cả hai đã xong → tính ngày đồng lòng (chỉ một lần mỗi ngày)
  const last = couple.streak?.lastDay ?? null;
  if (last === day) return;
  const current = last === yesterdayOf(day) ? (couple.streak?.current ?? 0) + 1 : 1;
  const best = Math.max(couple.streak?.best ?? 0, current);
  const res = await Couple.updateOne(
    { _id: couple._id, 'streak.lastDay': last },
    { $set: { 'streak.current': current, 'streak.best': best, 'streak.lastDay': day } },
  );
  if (!res.modifiedCount) return;

  await awardPoints({ coupleId, amount: TEAMWORK_POINTS, reason: 'teamwork', refId: new Types.ObjectId(board._id) });
  const bonus = STREAK_BONUS[current];
  if (bonus) await awardPoints({ coupleId, amount: bonus, reason: 'streak_bonus' });
  for (const m of couple.members) {
    notify(String(m), 'challenges', `Ngày đồng lòng thứ ${current} 🔥`, bonus ? `Chuỗi ${current} ngày! Thưởng thêm ${bonus} điểm 🎉` : `Cả hai đã xong nhiệm vụ hôm nay. +${TEAMWORK_POINTS} điểm đồng đội`, { screen: 'challenges' });
  }
}

/** Gói bảng nhiệm vụ để gửi về app */
export function boardView(board: InstanceType<typeof QuestBoard>) {
  return {
    quests: board.quests.map((q) => {
      const def = QUESTS[q.key as QuestKey];
      return { key: q.key, title: def?.title ?? q.key, emoji: def?.emoji ?? '⭐', screen: def?.screen ?? null, target: q.target, progress: Math.min(q.progress, q.target), done: Boolean(q.doneAt) };
    }),
    doneCount: board.quests.filter((q) => q.doneAt).length,
    total: board.quests.length,
    allDone: Boolean(board.allDoneAt),
  };
}
