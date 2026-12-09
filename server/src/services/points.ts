/**
 * Điểm, cấp độ tình yêu (bước 3.3) và huy hiệu (bước 3.5).
 *
 * Cấp độ: cần 50 điểm lên cấp 2, 200 điểm lên cấp 3, 450 lên cấp 4, 800 lên cấp 5...
 * (điểm để đạt cấp n = 50 × (n−1)²), càng lên cao càng cần nhiều điểm hơn.
 */
import { Types } from 'mongoose';
import { CoupleBadge, CoupleChallenge, Couple, DailyQuestion, PointLog } from '../models/index.js';
import { seedBadges, type SeedBadge } from '../seed/challenges.js';
import { THEME_PACKS } from '../seed/garden.js';
import { logActivity, notify } from './activity.js';

export const POINTS = {
  dailyAnswer: 5, // mỗi người trả lời câu hỏi hôm nay
} as const;

export function pointsForLevel(level: number) {
  return 50 * (level - 1) ** 2;
}

export function levelForPoints(points: number) {
  return Math.floor(Math.sqrt(Math.max(0, points) / 50)) + 1;
}

/** Thông tin thanh cấp độ để app vẽ */
export function levelInfo(points: number) {
  const level = levelForPoints(points);
  const from = pointsForLevel(level);
  const to = pointsForLevel(level + 1);
  return { points, level, levelStart: from, nextLevelAt: to, progress: (points - from) / (to - from) };
}

export type Reason = 'daily_question' | 'challenge' | 'series_bonus' | 'game' | 'garden' | 'gift' | 'badge' | 'quest' | 'teamwork' | 'streak_bonus';

/**
 * Cộng điểm cho cặp đôi, ghi lịch sử, cập nhật cấp độ, rồi kiểm tra huy hiệu mới.
 * Trả về cấp độ mới (nếu lên cấp) và các huy hiệu vừa mở.
 */
export async function awardPoints(input: {
  coupleId: string;
  userId?: string;
  amount: number;
  reason: Reason;
  refId?: Types.ObjectId;
}) {
  const couple = await Couple.findByIdAndUpdate(input.coupleId, { $inc: { points: input.amount } }, { returnDocument: 'after' });
  if (!couple) return { levelUp: null, badges: [] as SeedBadge[] };
  await PointLog.create({ coupleId: input.coupleId, userId: input.userId, amount: input.amount, reason: input.reason, refId: input.refId });

  let levelUp: number | null = null;
  const level = levelForPoints(couple.points);
  if (level > couple.level) {
    // Chỉ một yêu cầu được ghi "lên cấp" (tránh hai lần cộng điểm cùng lúc báo hai lần)
    const updated = await Couple.updateOne({ _id: couple._id, level: { $lt: level } }, { $set: { level } });
    if (updated.modifiedCount) {
      levelUp = level;
      // Bộ màu mới mở theo cấp (bước 7.4)
      const themes = THEME_PACKS.filter((t) => t.minLevel <= level).map((t) => t.key);
      await Couple.updateOne({ _id: couple._id }, { $addToSet: { unlockedThemes: { $each: themes } } });
      await logActivity({ coupleId: input.coupleId, actorId: input.userId ?? String(couple.members[0]), type: 'level_up', summary: `đã giúp cặp đôi lên cấp ${level} 🎉` });
      for (const m of couple.members) notify(String(m), 'challenges', `Lên cấp ${level}! 🎉`, 'Tình yêu của hai bạn vừa lớn thêm một bậc', { screen: 'challenges' });
    }
  }

  const badges = await checkBadges(input.coupleId, input.userId);
  return { levelUp, badges };
}

/** Đếm tiến độ cho từng loại điều kiện huy hiệu */
async function progressOf(coupleId: string) {
  const cid = new Types.ObjectId(coupleId);
  const [completed, revealed, couple, seriesDone, together, teamDays] = await Promise.all([
    CoupleChallenge.countDocuments({ coupleId: cid, status: 'completed' }),
    DailyQuestion.countDocuments({ coupleId: cid, revealedAt: { $ne: null } }),
    Couple.findById(cid).select('level streak'),
    PointLog.countDocuments({ coupleId: cid, reason: 'series_bonus' }),
    CoupleChallenge.countDocuments({ coupleId: cid, kind: 'together', status: 'completed' }),
    PointLog.countDocuments({ coupleId: cid, reason: 'teamwork' }),
  ]);
  return {
    challenges_completed: completed,
    daily_revealed: revealed,
    series_completed: seriesDone,
    level: couple?.level ?? 1,
    streak: couple?.streak?.best ?? 0,
    together_completed: together,
    team_days: teamDays,
  };
}

/** Mở các huy hiệu đã đủ điều kiện; trả về những huy hiệu vừa mở lần này */
export async function checkBadges(coupleId: string, actorId?: string) {
  const owned = new Set((await CoupleBadge.find({ coupleId }).select('badgeKey')).map((b) => b.badgeKey));
  const candidates = seedBadges.filter((b) => !owned.has(b.key));
  if (candidates.length === 0) return [];

  const progress = await progressOf(coupleId);
  const unlocked: SeedBadge[] = [];
  for (const b of candidates) {
    if (progress[b.condition.type] < b.condition.count) continue;
    try {
      await CoupleBadge.create({ coupleId, badgeKey: b.key });
      unlocked.push(b);
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e; // đã có người mở cùng lúc
    }
  }

  if (unlocked.length) {
    const couple = await Couple.findById(coupleId).select('members');
    for (const b of unlocked) {
      await logActivity({ coupleId, actorId: actorId ?? String(couple?.members[0]), type: 'badge_unlocked', summary: `đã mở huy hiệu "${b.title}" ${b.emoji}` });
    }
    for (const m of couple?.members ?? []) {
      notify(String(m), 'challenges', `Huy hiệu mới ${unlocked[0].emoji}`, `Hai bạn vừa mở "${unlocked.map((b) => b.title).join('", "')}"`, { screen: 'badges' });
    }
  }
  return unlocked;
}
