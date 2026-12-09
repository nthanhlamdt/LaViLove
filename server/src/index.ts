import { env } from './config/env.js';
import { connectDatabase } from './db/connect.js';
import { createApp } from './app.js';

await connectDatabase();

createApp().listen(env.PORT, () => {
  console.log(`🚀 Máy chủ Love đang chạy: http://localhost:${env.PORT}/health`);
});
