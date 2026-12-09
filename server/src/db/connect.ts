import mongoose from 'mongoose';
import { env } from '../config/env.js';

export async function connectDatabase(): Promise<boolean> {
  if (!env.MONGODB_URI) {
    console.warn('⚠️  Chưa có MONGODB_URI trong .env.local: máy chủ chạy nhưng chưa nối database.');
    return false;
  }
  try {
    await mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DB_NAME, serverSelectionTimeoutMS: 10_000 });
    console.log(`✅ Đã kết nối MongoDB (database: ${env.MONGODB_DB_NAME})`);
    return true;
  } catch (err) {
    console.error('❌ Không kết nối được MongoDB:', (err as Error).message);
    return false;
  }
}

export function databaseStatus(): 'connected' | 'connecting' | 'disconnected' {
  switch (mongoose.connection.readyState) {
    case 1: return 'connected';
    case 2: return 'connecting';
    default: return 'disconnected';
  }
}
