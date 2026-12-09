/**
 * Kế hoạch hẹn hò (giai đoạn 6): lịch hẹn + nhắc, danh sách muốn làm, gợi ý ngẫu nhiên, chuyến du lịch.
 * Cả hai cùng xem và cùng tích; chỉ người tạo được sửa/xoá buổi hẹn, mục muốn làm, chuyến đi.
 */
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { DateEvent, Trip, WishlistItem } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { notify } from '../services/activity.js';
import { trackQuest } from '../services/quests.js';
import { dateIdeas } from '../seed/dateIdeas.js';

export const planRoutes = Router();
planRoutes.use(requireAuth, requireCouple);

const isMine = (createdBy: unknown, userId: string) => String(createdBy) === userId;
const oid = z.string().regex(/^[a-f0-9]{24}$/i, 'Mã không hợp lệ');

/* ---------- 6.1 Lịch hẹn chung + nhắc ---------- */

type DateDoc = InstanceType<typeof DateEvent>;
const dateView = (d: DateDoc, userId: string) => ({
  id: String(d._id), title: d.title, startsAt: d.startsAt, placeName: d.placeName ?? null, note: d.note ?? null,
  remindMinutesBefore: d.remindMinutesBefore, mine: isMine(d.createdBy, userId),
});

const dateSchema = z.object({
  title: z.string().trim().min(1, 'Hãy đặt tên buổi hẹn').max(80, 'Tên tối đa 80 ký tự'),
  startsAt: z.coerce.date(),
  placeName: z.string().trim().max(120).nullable().optional(),
  note: z.string().trim().max(1000).nullable().optional(),
  remindMinutesBefore: z.number().int().min(0).max(7 * 24 * 60).default(60),
});

/** GET /plans/dates: sắp tới (gần nhất trước) và đã qua (mới nhất trước) */
planRoutes.get('/dates', async (req, res) => {
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    DateEvent.find({ coupleId: req.coupleId, startsAt: { $gte: now } }).sort({ startsAt: 1 }).limit(50),
    DateEvent.find({ coupleId: req.coupleId, startsAt: { $lt: now } }).sort({ startsAt: -1 }).limit(20),
  ]);
  res.json({ upcoming: upcoming.map((d) => dateView(d, req.userId!)), past: past.map((d) => dateView(d, req.userId!)) });
});

planRoutes.post('/dates', async (req, res) => {
  const body = parseBody(dateSchema, req);
  if (body.startsAt.getTime() < Date.now() - 60_000) throw new HttpError(400, 'Thời gian hẹn phải ở tương lai');
  const d = await DateEvent.create({ coupleId: req.coupleId, createdBy: req.userId, ...body, placeName: body.placeName || undefined, note: body.note || undefined });
  notify(req.partnerId!, 'dates', 'Có buổi hẹn mới 📅', `${d.title} · ${d.startsAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })}`, { screen: 'plans' });
  res.status(201).json({ date: dateView(d, req.userId!) });
});

async function findDate(id: string, coupleId: string, userId: string) {
  const d = await DateEvent.findOne({ _id: id, coupleId }).catch(() => null);
  if (!d) throw new HttpError(404, 'Không tìm thấy buổi hẹn');
  if (!isMine(d.createdBy, userId)) throw new HttpError(403, 'Chỉ người tạo mới sửa hoặc xoá được buổi hẹn');
  return d;
}

planRoutes.patch('/dates/:id', async (req, res) => {
  const body = parseBody(dateSchema.partial(), req);
  const d = await findDate(String(req.params.id), req.coupleId!, req.userId!);
  if (body.startsAt || body.remindMinutesBefore !== undefined) d.reminderSentAt = undefined; // đổi giờ thì nhắc lại
  d.set({ ...body, placeName: body.placeName === null ? undefined : body.placeName ?? d.placeName, note: body.note === null ? undefined : body.note ?? d.note });
  await d.save();
  res.json({ date: dateView(d, req.userId!) });
});

planRoutes.delete('/dates/:id', async (req, res) => {
  const d = await findDate(String(req.params.id), req.coupleId!, req.userId!);
  await d.deleteOne();
  res.json({ ok: true });
});

/* ---------- 6.2 Danh sách muốn làm ---------- */

const KINDS = ['place', 'food', 'movie', 'goal'] as const;
type WishDoc = InstanceType<typeof WishlistItem>;
const wishView = (w: WishDoc, userId: string) => ({
  id: String(w._id), kind: w.kind, title: w.title, note: w.note ?? null, done: Boolean(w.doneAt), doneAt: w.doneAt ?? null,
  memoryId: w.memoryId ? String(w.memoryId) : null, mine: isMine(w.createdBy, userId), createdAt: w.get('createdAt') as Date,
});

planRoutes.get('/wishlist', async (req, res) => {
  const kind = z.enum(KINDS).optional().safeParse(req.query.kind);
  const list = await WishlistItem.find({ coupleId: req.coupleId, ...(kind.success && kind.data ? { kind: kind.data } : {}) }).sort({ doneAt: 1, createdAt: -1 });
  res.json({ items: list.map((w) => wishView(w, req.userId!)) });
});

const wishSchema = z.object({
  kind: z.enum(KINDS),
  title: z.string().trim().min(1, 'Hãy nhập tên').max(120, 'Tên tối đa 120 ký tự'),
  note: z.string().trim().max(500).nullable().optional(),
});

planRoutes.post('/wishlist', async (req, res) => {
  const body = parseBody(wishSchema, req);
  const w = await WishlistItem.create({ coupleId: req.coupleId, createdBy: req.userId, ...body, note: body.note || undefined });
  await trackQuest(req.userId!, req.coupleId!, 'add_wish');
  res.status(201).json({ item: wishView(w, req.userId!) });
});

const wishPatch = wishSchema.partial().extend({ done: z.boolean().optional(), memoryId: oid.nullable().optional() });

/** PATCH /plans/wishlist/:id: ai cũng đánh dấu "đã làm" được; sửa tên/ghi chú thì chỉ người tạo */
planRoutes.patch('/wishlist/:id', async (req, res) => {
  const { done, memoryId, ...rest } = parseBody(wishPatch, req);
  const w = await WishlistItem.findOne({ _id: req.params.id, coupleId: req.coupleId }).catch(() => null);
  if (!w) throw new HttpError(404, 'Không tìm thấy mục này');
  if (Object.keys(rest).length && !isMine(w.createdBy, req.userId!)) throw new HttpError(403, 'Chỉ người thêm mới sửa được mục này');
  w.set({ ...rest, ...(rest.note === null ? { note: undefined } : {}) });
  const justDone = done === true && !w.doneAt;
  if (done !== undefined) w.doneAt = done ? w.doneAt ?? new Date() : undefined;
  if (memoryId !== undefined) w.memoryId = memoryId ? new Types.ObjectId(memoryId) : undefined;
  await w.save();
  if (justDone) notify(req.partnerId!, 'dates', 'Đã làm được rồi ✅', `"${w.title}" vừa được đánh dấu đã làm`, { screen: 'plans' });
  res.json({
    item: wishView(w, req.userId!),
    // Gợi ý lưu lại thành khoảnh khắc (bước 6.2)
    suggestMemory: justDone && !w.memoryId ? { title: w.title, wishlistItemId: String(w._id) } : null,
  });
});

planRoutes.delete('/wishlist/:id', async (req, res) => {
  const w = await WishlistItem.findOne({ _id: req.params.id, coupleId: req.coupleId }).catch(() => null);
  if (!w) throw new HttpError(404, 'Không tìm thấy mục này');
  if (!isMine(w.createdBy, req.userId!)) throw new HttpError(403, 'Chỉ người thêm mới xoá được mục này');
  await w.deleteOne();
  res.json({ ok: true });
});

/* ---------- 6.3 Gợi ý hẹn ngẫu nhiên ---------- */

/** GET /plans/ideas/random?not=<chỉ số lần trước>: luôn khác ý tưởng vừa ra */
planRoutes.get('/ideas/random', async (req, res) => {
  const not = Number(req.query.not);
  let i = randomInt(dateIdeas.length);
  if (dateIdeas.length > 1 && i === not) i = (i + 1 + randomInt(dateIdeas.length - 1)) % dateIdeas.length;
  res.json({ idea: { index: i, ...dateIdeas[i] } });
});

/* ---------- 6.4 Chuyến du lịch ---------- */

type TripDoc = InstanceType<typeof Trip>;
const tripView = (t: TripDoc, userId: string) => ({
  id: String(t._id), title: t.title, destination: t.destination ?? null, startDate: t.startDate ?? null, endDate: t.endDate ?? null,
  mine: isMine(t.createdBy, userId),
  checklist: t.checklist.map((c) => ({ id: String(c._id), text: c.text, done: c.done, doneBy: c.doneBy ? String(c.doneBy) : null, doneByMe: c.doneBy ? String(c.doneBy) === userId : false })),
  progress: { done: t.checklist.filter((c) => c.done).length, total: t.checklist.length },
});

const tripSchema = z.object({
  title: z.string().trim().min(1, 'Hãy đặt tên chuyến đi').max(80),
  destination: z.string().trim().max(120).nullable().optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  checklist: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
}).refine((t) => !t.startDate || !t.endDate || t.endDate >= t.startDate, 'Ngày về phải sau ngày đi');

planRoutes.get('/trips', async (req, res) => {
  const list = await Trip.find({ coupleId: req.coupleId }).sort({ startDate: -1, createdAt: -1 });
  res.json({ trips: list.map((t) => tripView(t, req.userId!)) });
});

planRoutes.post('/trips', async (req, res) => {
  const { checklist, ...body } = parseBody(tripSchema, req);
  const t = await Trip.create({
    coupleId: req.coupleId, createdBy: req.userId, ...body, destination: body.destination || undefined,
    startDate: body.startDate ?? undefined, endDate: body.endDate ?? undefined,
    checklist: (checklist ?? []).map((text) => ({ text })),
  });
  notify(req.partnerId!, 'dates', 'Chuyến đi mới ✈️', `Người ấy vừa lên kế hoạch "${t.title}"`, { screen: 'plans' });
  res.status(201).json({ trip: tripView(t, req.userId!) });
});

async function findTrip(id: string, coupleId: string) {
  const t = await Trip.findOne({ _id: id, coupleId }).catch(() => null);
  if (!t) throw new HttpError(404, 'Không tìm thấy chuyến đi');
  return t;
}

planRoutes.get('/trips/:id', async (req, res) => {
  res.json({ trip: tripView(await findTrip(String(req.params.id), req.coupleId!), req.userId!) });
});

planRoutes.patch('/trips/:id', async (req, res) => {
  const body = parseBody(z.object({
    title: z.string().trim().min(1).max(80).optional(),
    destination: z.string().trim().max(120).nullable().optional(),
    startDate: z.coerce.date().nullable().optional(),
    endDate: z.coerce.date().nullable().optional(),
  }), req);
  const t = await findTrip(String(req.params.id), req.coupleId!);
  if (!isMine(t.createdBy, req.userId!)) throw new HttpError(403, 'Chỉ người tạo mới sửa được chuyến đi');
  for (const [k, v] of Object.entries(body)) t.set(k, v === null ? undefined : v);
  if (t.startDate && t.endDate && t.endDate < t.startDate) throw new HttpError(400, 'Ngày về phải sau ngày đi');
  await t.save();
  res.json({ trip: tripView(t, req.userId!) });
});

planRoutes.delete('/trips/:id', async (req, res) => {
  const t = await findTrip(String(req.params.id), req.coupleId!);
  if (!isMine(t.createdBy, req.userId!)) throw new HttpError(403, 'Chỉ người tạo mới xoá được chuyến đi');
  await t.deleteOne();
  res.json({ ok: true });
});

/** Cả hai cùng thêm việc và cùng tích */
planRoutes.post('/trips/:id/items', async (req, res) => {
  const { text } = parseBody(z.object({ text: z.string().trim().min(1, 'Việc cần làm không được trống').max(120) }), req);
  const t = await Trip.findOneAndUpdate({ _id: req.params.id, coupleId: req.coupleId }, { $push: { checklist: { text } } }, { returnDocument: 'after' }).catch(() => null);
  if (!t) throw new HttpError(404, 'Không tìm thấy chuyến đi');
  res.status(201).json({ trip: tripView(t, req.userId!) });
});

planRoutes.patch('/trips/:id/items/:itemId', async (req, res) => {
  const { done } = parseBody(z.object({ done: z.boolean() }), req);
  const t = await Trip.findOneAndUpdate(
    { _id: req.params.id, coupleId: req.coupleId, 'checklist._id': req.params.itemId },
    done ? { $set: { 'checklist.$.done': true, 'checklist.$.doneBy': req.userId } } : { $set: { 'checklist.$.done': false }, $unset: { 'checklist.$.doneBy': 1 } },
    { returnDocument: 'after' },
  ).catch(() => null);
  if (!t) throw new HttpError(404, 'Không tìm thấy việc này');
  res.json({ trip: tripView(t, req.userId!) });
});

planRoutes.delete('/trips/:id/items/:itemId', async (req, res) => {
  const t = await Trip.findOneAndUpdate({ _id: req.params.id, coupleId: req.coupleId }, { $pull: { checklist: { _id: req.params.itemId } } }, { returnDocument: 'after' }).catch(() => null);
  if (!t) throw new HttpError(404, 'Không tìm thấy chuyến đi');
  res.json({ trip: tripView(t, req.userId!) });
});
