/**
 * Nạp dữ liệu soạn sẵn vào database. Chạy lại bao nhiêu lần cũng được: dữ liệu đã có thì giữ nguyên.
 */
import { Badge, Challenge, ChallengeSeries, Question } from '../models/index.js';
import { seedQuestions } from './questions.js';
import { seedBadges, seedChallenges, seedSeries } from './challenges.js';

/** Nạp ngân hàng câu hỏi; trả về số câu mới thêm và tổng số câu soạn sẵn đang có */
export async function seedQuestionBank() {
  const result = await Question.bulkWrite(
    seedQuestions.map((q) => ({
      updateOne: {
        filter: { text: q.text, source: 'seed', coupleId: null },
        update: { $setOnInsert: { ...q, source: 'seed', coupleId: null, active: true } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  const total = await Question.countDocuments({ source: 'seed', active: true });
  return { added: result.upsertedCount, total };
}

/** Nạp thử thách, chuỗi thử thách và huy hiệu (giai đoạn 3) */
export async function seedChallengeBank() {
  // Thử thách: tiêu đề là khoá; mô tả, loại, điểm luôn cập nhật theo file soạn sẵn
  const ch = await Challenge.bulkWrite(
    seedChallenges.map((c) => ({
      updateOne: {
        filter: { title: c.title, source: 'seed', coupleId: null },
        update: { $set: { description: c.description, category: c.category, points: c.points, mode: c.mode ?? 'any' }, $setOnInsert: { title: c.title, source: 'seed', coupleId: null, active: true } },
        upsert: true,
      },
    })),
    { ordered: false },
  );

  const all = await Challenge.find({ source: 'seed', coupleId: null }).select('title');
  const idByTitle = new Map(all.map((c) => [c.title, c._id]));
  for (const s of seedSeries) {
    const challengeIds = s.steps.map((t) => {
      const id = idByTitle.get(t);
      if (!id) throw new Error(`Chuỗi "${s.title}" dùng thử thách không tồn tại: "${t}"`);
      return id;
    });
    if (challengeIds.length !== s.lengthDays) throw new Error(`Chuỗi "${s.title}" phải có đúng ${s.lengthDays} bước`);
    await ChallengeSeries.updateOne(
      { title: s.title },
      { $set: { description: s.description, lengthDays: s.lengthDays, bonusPoints: s.bonusPoints, challengeIds } },
      { upsert: true },
    );
  }

  await Badge.bulkWrite(
    seedBadges.map((b) => ({
      updateOne: { filter: { key: b.key }, update: { $set: b }, upsert: true },
    })),
    { ordered: false },
  );

  const total = await Challenge.countDocuments({ source: 'seed', active: true });
  return { added: ch.upsertedCount, total, series: seedSeries.length, badges: seedBadges.length };
}
