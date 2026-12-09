/**
 * Kiểm tra từng dịch vụ bên ngoài đã điền khoá đúng chưa.
 * Chạy: npm run check:services
 */
import mongoose from 'mongoose';
import { env, configured } from '../config/env.js';
import { connectDatabase } from '../db/connect.js';
import { pingCloudinary } from '../services/cloudinary.js';
import { chat } from '../services/ai.js';

type Row = { service: string; status: string };
const rows: Row[] = [];
const ok = (service: string, msg = 'OK') => rows.push({ service, status: `✅ ${msg}` });
const skip = (service: string, msg: string) => rows.push({ service, status: `⏭️  ${msg}` });
const fail = (service: string, err: unknown) => rows.push({ service, status: `❌ ${(err as Error).message ?? err}` });

// 1. MongoDB
if (!configured.database) skip('MongoDB', 'chưa điền MONGODB_URI');
else if (await connectDatabase()) ok('MongoDB', `đã kết nối (${env.MONGODB_DB_NAME})`);
else fail('MongoDB', new Error('không kết nối được, xem lỗi ở trên'));

// 2. Cloudinary
if (!configured.cloudinary) skip('Cloudinary', 'chưa điền CLOUDINARY_*');
else {
  try {
    await pingCloudinary();
    ok('Cloudinary');
  } catch (e) {
    fail('Cloudinary', e);
  }
}

// 3. Expo Push không cần khoá
ok('Expo Push', env.EXPO_ACCESS_TOKEN ? 'có access token' : 'sẵn sàng (không cần khoá)');

// 4. OpenRouter: model có tồn tại không, rồi gọi thử một câu
if (!configured.ai) skip('OpenRouter', 'chưa điền OPENROUTER_API_KEY');
else {
  try {
    const res = await fetch(`${env.OPENROUTER_BASE_URL}/models`);
    const { data } = (await res.json()) as { data: { id: string }[] };
    const missing = env.OPENROUTER_MODEL.filter((id) => !data.some((m) => m.id === id));
    if (missing.length) {
      const free = data.filter((m) => m.id.endsWith(':free')).slice(0, 8).map((m) => m.id);
      throw new Error(`model không còn: ${missing.join(', ')}. Vài model miễn phí: ${free.join(', ')}`);
    }
    const { text, model } = await chat([{ role: 'user', content: 'Chào một câu thật ngắn cho cặp đôi.' }]);
    ok('OpenRouter', `${model} → "${text.slice(0, 50)}"`);
  } catch (e) {
    fail('OpenRouter', e);
  }
}

console.log('\nKết quả kiểm tra dịch vụ:');
console.table(rows);
await mongoose.disconnect();
