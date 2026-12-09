/**
 * Thư hẹn giờ / thư gửi tương lai (bước 2.7).
 * Trước giờ mở, người nhận chỉ thấy phong bì khoá: máy chủ không gửi nội dung thư về app.
 * Người viết luôn đọc lại được thư của mình, và được xoá khi người nhận chưa mở.
 */
import { Router } from 'express';
import { z } from 'zod';
import { Letter } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { logActivity, notify } from '../services/activity.js';
import { env } from '../config/env.js';

export const letterRoutes = Router();
letterRoutes.use(requireAuth, requireCouple);

type LetterDoc = InstanceType<typeof Letter>;

function publicLetter(l: LetterDoc, userId: string) {
  const mine = String(l.authorId) === userId;
  const locked = !mine && l.opensAt.getTime() > Date.now();
  return {
    id: String(l._id),
    authorId: String(l.authorId),
    mine,
    title: l.title ?? null,
    opensAt: l.opensAt,
    openedAt: l.openedAt ?? null,
    createdAt: l.get('createdAt') as Date,
    locked,
    // Nội dung chỉ có khi được phép đọc
    ...(locked ? {} : { body: l.body }),
  };
}

const MIN_DELAY = 60_000; // ít nhất 1 phút sau (đủ để thử nhanh bước 2.7)
const MAX_DELAY = 10 * 365 * 86_400_000; // tối đa 10 năm

const letterSchema = z.object({
  title: z.string().trim().max(80, 'Tiêu đề tối đa 80 ký tự').nullable().optional(),
  body: z.string().trim().min(1, 'Thư chưa có nội dung').max(10000, 'Thư tối đa 10.000 ký tự'),
  opensAt: z.coerce.date('Ngày mở thư không hợp lệ'),
});

function formatOpensAt(d: Date) {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: env.APP_TIMEZONE, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(d);
}

/** POST /letters: viết thư cho người ấy */
letterRoutes.post('/', async (req, res) => {
  const body = parseBody(letterSchema, req);
  const delay = body.opensAt.getTime() - Date.now();
  if (delay < MIN_DELAY) throw new HttpError(400, 'Ngày mở thư phải ở tương lai (ít nhất 1 phút nữa)');
  if (delay > MAX_DELAY) throw new HttpError(400, 'Ngày mở thư tối đa 10 năm nữa thôi nhé');

  const l = await Letter.create({ ...body, title: body.title || null, coupleId: req.coupleId, authorId: req.userId });
  await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'sent_letter', refId: l._id, summary: 'đã gửi bạn một lá thư hẹn giờ' });
  notify(req.partnerId!, 'messages', 'Bạn có thư hẹn giờ 💌', `Người ấy gửi bạn một lá thư, mở được lúc ${formatOpensAt(l.opensAt)}`, { screen: 'letters' });
  res.status(201).json({ letter: publicLetter(l, req.userId!) });
});

/** GET /letters: thư nhận được và thư đã gửi */
letterRoutes.get('/', async (req, res) => {
  const list = await Letter.find({ coupleId: req.coupleId }).sort({ opensAt: -1 });
  const views = list.map((l) => publicLetter(l, req.userId!));
  res.json({ received: views.filter((l) => !l.mine), sent: views.filter((l) => l.mine) });
});

async function findLetter(id: string, coupleId: string) {
  const l = await Letter.findOne({ _id: id, coupleId }).catch(() => null);
  if (!l) throw new HttpError(404, 'Không tìm thấy lá thư');
  return l;
}

/** GET /letters/:id: đọc thư. Người nhận đọc lần đầu thì ghi "đã mở" và báo cho người viết. */
letterRoutes.get('/:id', async (req, res) => {
  const l = await findLetter(String(req.params.id), req.coupleId!);
  const mine = String(l.authorId) === req.userId;
  if (!mine && l.opensAt.getTime() > Date.now()) {
    throw new HttpError(403, `Thư này chưa tới ngày mở. Hẹn bạn lúc ${formatOpensAt(l.opensAt)} nhé!`);
  }
  if (!mine && !l.openedAt) {
    // Chỉ lần mở đầu tiên mới ghi lại (tránh hai máy mở cùng lúc ghi hai lần)
    const first = await Letter.findOneAndUpdate({ _id: l._id, openedAt: null }, { $set: { openedAt: new Date() } }, { returnDocument: 'after' });
    if (first) {
      l.openedAt = first.openedAt;
      await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'opened_letter', refId: l._id, summary: 'đã mở lá thư của bạn' });
      notify(req.partnerId!, 'messages', 'Thư đã được mở 💞', 'Người ấy vừa đọc lá thư hẹn giờ của bạn', { screen: 'letters' });
    }
  }
  res.json({ letter: publicLetter(l, req.userId!) });
});

/** DELETE /letters/:id: chỉ người viết, và chỉ khi người nhận chưa mở */
letterRoutes.delete('/:id', async (req, res) => {
  const l = await findLetter(String(req.params.id), req.coupleId!);
  if (String(l.authorId) !== req.userId) throw new HttpError(403, 'Chỉ người viết mới xoá được thư');
  if (l.openedAt) throw new HttpError(409, 'Người ấy đã mở thư rồi, không xoá được nữa');
  await l.deleteOne();
  res.json({ ok: true });
});
