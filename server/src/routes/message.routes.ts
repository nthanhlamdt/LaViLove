/**
 * Lời yêu thương, chào buổi sáng/tối (bước 2.5). Người kia nhận thông báo đẩy (bước 2.6).
 */
import { Router } from 'express';
import { z } from 'zod';
import { Message } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { logActivity, notify } from '../services/activity.js';
import { trackQuest } from '../services/quests.js';

export const messageRoutes = Router();
messageRoutes.use(requireAuth, requireCouple);

type MessageDoc = InstanceType<typeof Message>;

export function publicMessage(m: MessageDoc) {
  return {
    id: String(m._id),
    senderId: String(m.senderId),
    kind: m.kind,
    text: m.text ?? '',
    seenAt: m.seenAt ?? null,
    createdAt: m.get('createdAt') as Date,
  };
}

/** Lời mặc định khi chào mà không viết gì */
const DEFAULT_TEXT = {
  love: '',
  good_morning: 'Chào buổi sáng! Chúc một ngày thật vui nhé ☀️',
  good_night: 'Chúc ngủ ngon, mơ đẹp nha 🌙',
} as const;

const PUSH_TITLE = {
  love: 'Lời yêu thương 💌',
  good_morning: 'Chào buổi sáng ☀️',
  good_night: 'Chúc ngủ ngon 🌙',
} as const;

const sendSchema = z.object({
  kind: z.enum(['love', 'good_morning', 'good_night']).default('love'),
  text: z.string().trim().max(500, 'Lời nhắn tối đa 500 ký tự').optional(),
});

/** POST /messages */
messageRoutes.post('/', async (req, res) => {
  const { kind, text } = parseBody(sendSchema, req);
  const finalText = text || DEFAULT_TEXT[kind];
  if (!finalText) throw new HttpError(400, 'Hãy viết lời nhắn nhé');

  const m = await Message.create({ coupleId: req.coupleId, senderId: req.userId, kind, text: finalText });
  await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'sent_message', refId: m._id, summary: 'đã gửi bạn một lời nhắn' });
  notify(req.partnerId!, 'messages', PUSH_TITLE[kind], finalText, { screen: 'messages' });
  await trackQuest(req.userId!, req.coupleId!, 'send_message');
  res.status(201).json({ message: publicMessage(m) });
});

const listQuery = z.object({
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

/** GET /messages?before=ISO&limit=30: lời nhắn của cả hai, mới nhất trước */
messageRoutes.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, 'Tham số không hợp lệ');
  const { before, limit } = parsed.data;
  const list = await Message.find({
    coupleId: req.coupleId,
    kind: { $in: ['love', 'good_morning', 'good_night'] },
    ...(before ? { createdAt: { $lt: before } } : {}),
  })
    .sort({ createdAt: -1 })
    .limit(limit + 1);
  const page = list.slice(0, limit);
  res.json({
    items: page.map(publicMessage),
    nextBefore: list.length > limit ? page[page.length - 1].get('createdAt') : null,
  });
});

/** POST /messages/seen: đánh dấu đã xem mọi lời nhắn người ấy gửi mình */
messageRoutes.post('/seen', async (req, res) => {
  const r = await Message.updateMany(
    { coupleId: req.coupleId, senderId: req.partnerId, seenAt: null },
    { $set: { seenAt: new Date() } },
  );
  res.json({ updated: r.modifiedCount });
});
