import express from 'express';
import cors from 'cors';
import { configured, env } from './config/env.js';
import { databaseStatus } from './db/connect.js';
import { errorHandler } from './utils/http.js';
import { authRoutes } from './routes/auth.routes.js';
import { meRoutes } from './routes/me.routes.js';
import { pairRoutes } from './routes/pair.routes.js';
import { coupleRoutes } from './routes/couple.routes.js';
import { uploadRoutes } from './routes/upload.routes.js';
import { dailyRoutes } from './routes/daily.routes.js';
import { moodRoutes } from './routes/mood.routes.js';
import { messageRoutes } from './routes/message.routes.js';
import { letterRoutes } from './routes/letter.routes.js';
import { challengeRoutes } from './routes/challenge.routes.js';
import { mediaRoutes } from './routes/media.routes.js';
import { memoryRoutes } from './routes/memory.routes.js';
import { journalRoutes } from './routes/journal.routes.js';
import { questRoutes } from './routes/quest.routes.js';
import { gameRoutes } from './routes/game.routes.js';
import { planRoutes } from './routes/plan.routes.js';
import { gardenRoutes } from './routes/garden.routes.js';
import { aiRoutes } from './routes/ai.routes.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // Trang kiểm tra sức khoẻ máy chủ (bước 0.3 và 0.4 của plan.md)
  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      database: databaseStatus(),
      services: {
        cloudinary: configured.cloudinary ? 'configured' : 'missing_keys',
        expoPush: 'ready',
        ai: configured.ai ? `openrouter (${env.OPENROUTER_MODEL.join(', ')})` : 'missing_keys',
      },
    });
  });

  app.use('/auth', authRoutes);
  app.use('/me', meRoutes);
  app.use('/pair', pairRoutes);
  app.use('/couple', coupleRoutes);
  app.use('/uploads', uploadRoutes);
  app.use('/daily', dailyRoutes);
  app.use('/moods', moodRoutes);
  app.use('/messages', messageRoutes);
  app.use('/letters', letterRoutes);
  app.use('/challenges', challengeRoutes);
  app.use('/media', mediaRoutes);
  app.use('/memories', memoryRoutes);
  app.use('/journal', journalRoutes);
  app.use('/quests', questRoutes);
  app.use('/games', gameRoutes);
  app.use('/plans', planRoutes);
  app.use('/garden', gardenRoutes);
  app.use('/ai', aiRoutes);

  app.use((_req, res) => res.status(404).json({ error: 'Không tìm thấy đường dẫn này' }));
  app.use(errorHandler);
  return app;
}
