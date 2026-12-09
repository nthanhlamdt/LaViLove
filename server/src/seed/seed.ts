/**
 * Nạp dữ liệu soạn sẵn vào database. Chạy lại bao nhiêu lần cũng được: câu đã có thì giữ nguyên.
 */
import { Question } from '../models/index.js';
import { seedQuestions } from './questions.js';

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
