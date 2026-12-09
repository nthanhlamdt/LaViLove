import { env } from './config/env.js';
import { connectDatabase } from './db/connect.js';
import { createApp } from './app.js';
import { seedChallengeBank, seedQuestionBank } from './seed/seed.js';

// Mỗi lần khởi động thì nạp câu hỏi, thử thách soạn sẵn còn thiếu (không nạp trùng), để Render không cần chạy tay
if (await connectDatabase()) {
  const q = await seedQuestionBank().catch((e: Error) => console.error('❌ Nạp câu hỏi lỗi:', e.message));
  if (q?.added) console.log(`📚 Đã nạp thêm ${q.added} câu hỏi (tổng ${q.total})`);
  const c = await seedChallengeBank().catch((e: Error) => console.error('❌ Nạp thử thách lỗi:', e.message));
  if (c?.added) console.log(`🎯 Đã nạp thêm ${c.added} thử thách (tổng ${c.total})`);
}

createApp().listen(env.PORT, () => {
  console.log(`🚀 Máy chủ Love đang chạy: http://localhost:${env.PORT}/health`);
});
