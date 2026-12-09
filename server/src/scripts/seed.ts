/**
 * Nạp dữ liệu soạn sẵn (câu hỏi mỗi ngày...) vào MongoDB.
 * Chạy: npm run seed
 */
import mongoose from 'mongoose';
import { connectDatabase } from '../db/connect.js';
import { seedQuestionBank } from '../seed/seed.js';

if (!(await connectDatabase())) process.exit(1);

const q = await seedQuestionBank();
console.log(`📚 Câu hỏi mỗi ngày: thêm mới ${q.added}, tổng cộng ${q.total} câu`);

await mongoose.disconnect();
