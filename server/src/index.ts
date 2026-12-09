import { env } from './config/env.js';
import { connectDatabase } from './db/connect.js';
import { createApp } from './app.js';
import { seedChallengeBank, seedQuestionBank } from './seed/seed.js';
import { startScheduler } from './services/scheduler.js';
import { attachRealtime } from './services/realtime.js';

// Mỗi lần khởi động thì nạp câu hỏi, thử thách soạn sẵn còn thiếu (không nạp trùng), để Render không cần chạy tay
if (await connectDatabase()) {
  // Đồng bộ chỉ mục (bỏ chỉ mục cũ "mỗi ngày một thử thách" để mỗi ngày có thử thách chung + riêng)
  const { CoupleChallenge, Media } = await import('./models/index.js');
  await Promise.all([CoupleChallenge.syncIndexes(), Media.syncIndexes()]).catch((e: Error) => console.error('❌ Đồng bộ chỉ mục lỗi:', e.message));
  const q = await seedQuestionBank().catch((e: Error) => console.error('❌ Nạp câu hỏi lỗi:', e.message));
  if (q?.added) console.log(`📚 Đã nạp thêm ${q.added} câu hỏi (tổng ${q.total})`);
  const c = await seedChallengeBank().catch((e: Error) => console.error('❌ Nạp thử thách lỗi:', e.message));
  if (c?.added) console.log(`🎯 Đã nạp thêm ${c.added} thử thách (tổng ${c.total})`);
  startScheduler();
}

const server = createApp().listen(env.PORT, () => {
  console.log(`🚀 Máy chủ Love đang chạy: http://localhost:${env.PORT}/health`);
});
// Ôm/hôn ảo theo thời gian thực (bước 7.3)
attachRealtime(server);
