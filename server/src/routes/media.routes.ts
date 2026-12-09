/**
 * Album chung (bước 4.1) và video ≤ 60 giây (bước 4.2).
 * Luật: cả hai cùng xem, thả tim, bình luận; chỉ người đăng được sửa/xoá (mục 5 của plan.md).
 */
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { JournalEntry, Media, Memory } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { env, configured } from '../config/env.js';
import { mediaInputSchema, publicMedia, verifyMediaInput } from '../utils/media.js';
import { deleteAsset } from '../services/cloudinary.js';
import { logActivity } from '../services/activity.js';

export const mediaRoutes = Router();
mediaRoutes.use(requireAuth, requireCouple);

/** "2026-12" → khoảng thời gian của tháng đó theo giờ Việt Nam */
function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return { $gte: new Date(`${month}-01T00:00:00+07:00`), $lt: new Date(`${next}-01T00:00:00+07:00`) };
}

const listQuery = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Tháng phải có dạng YYYY-MM').optional(),
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(60).default(30),
});

/** GET /media?month=2026-12&before=ISO: lưới album, mới nhất trước */
mediaRoutes.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Tham số không hợp lệ');
  const { month, before, limit } = parsed.data;
  const takenAt: { $gte?: Date; $lt?: Date } = month ? monthRange(month) : {};
  // Trang sau: chỉ lấy ảnh cũ hơn ảnh cuối của trang trước
  if (before && (!takenAt.$lt || before < takenAt.$lt)) takenAt.$lt = before;

  const list = await Media.find({
    coupleId: req.coupleId,
    inAlbum: true,
    origin: { $ne: 'avatar' },
    ...(Object.keys(takenAt).length ? { takenAt } : {}),
  })
    .sort({ takenAt: -1, _id: -1 })
    .limit(limit + 1);
  const page = list.slice(0, limit);
  res.json({
    items: page.map((m) => publicMedia(m, req.userId!)),
    nextBefore: list.length > limit ? page[page.length - 1].takenAt : null,
  });
});

/** GET /media/months: các tháng có ảnh, để lọc theo tháng */
mediaRoutes.get('/months', async (req, res) => {
  const rows = await Media.aggregate<{ _id: string; count: number }>([
    { $match: { coupleId: new Types.ObjectId(req.coupleId), inAlbum: true, origin: { $ne: 'avatar' } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$takenAt', timezone: env.APP_TIMEZONE } }, count: { $sum: 1 } } },
    { $sort: { _id: -1 } },
  ]);
  res.json({ months: rows.map((r) => ({ month: r._id, count: r.count })) });
});

const createSchema = mediaInputSchema.extend({
  caption: z.string().trim().max(300, 'Chú thích tối đa 300 ký tự').nullable().optional(),
  takenAt: z.coerce.date().refine((d) => d <= new Date(Date.now() + 86_400_000), 'Ngày chụp không thể ở tương lai').optional(),
});

/** POST /media: đăng ảnh/video vào album */
mediaRoutes.post('/', async (req, res) => {
  const body = parseBody(createSchema, req);
  const file = await verifyMediaInput(body, req.coupleId!);
  const m = await Media.create({
    coupleId: req.coupleId, uploadedBy: req.userId, kind: file.kind, url: file.url, cloudinaryPublicId: file.publicId,
    width: file.width, height: file.height, durationSec: file.durationSec, bytes: file.bytes,
    caption: body.caption || undefined, takenAt: body.takenAt ?? new Date(), origin: 'album', inAlbum: true,
  });
  await logActivity({
    coupleId: req.coupleId!, actorId: req.userId!, type: 'uploaded_media', refId: m._id,
    summary: file.kind === 'video' ? 'đã đăng một video vào album' : 'đã đăng một ảnh vào album',
  });
  res.status(201).json({ media: publicMedia(m, req.userId!, { full: true }) });
});

async function findMedia(id: string, coupleId: string) {
  const m = await Media.findOne({ _id: id, coupleId }).catch(() => null);
  if (!m) throw new HttpError(404, 'Không tìm thấy ảnh/video');
  return m;
}

function ensureOwner(m: InstanceType<typeof Media>, userId: string) {
  if (String(m.uploadedBy) !== userId) throw new HttpError(403, 'Chỉ người đăng mới sửa hoặc xoá được');
}

/** GET /media/:id: xem chi tiết kèm bình luận */
mediaRoutes.get('/:id', async (req, res) => {
  const m = await findMedia(String(req.params.id), req.coupleId!);
  if (!m.inAlbum) throw new HttpError(404, 'Không tìm thấy ảnh/video');
  res.json({ media: publicMedia(m, req.userId!, { full: true }) });
});

const patchSchema = z.object({
  caption: z.string().trim().max(300, 'Chú thích tối đa 300 ký tự').nullable().optional(),
  takenAt: z.coerce.date().optional(),
});

/** PATCH /media/:id: sửa chú thích, ngày chụp (chỉ người đăng) */
mediaRoutes.patch('/:id', async (req, res) => {
  const body = parseBody(patchSchema, req);
  const m = await findMedia(String(req.params.id), req.coupleId!);
  ensureOwner(m, req.userId!);
  if (body.caption !== undefined) m.caption = body.caption || undefined;
  if (body.takenAt) m.takenAt = body.takenAt;
  await m.save();
  res.json({ media: publicMedia(m, req.userId!, { full: true }) });
});

/** DELETE /media/:id: xoá (chỉ người đăng), gỡ khỏi khoảnh khắc/nhật ký và kho Cloudinary */
mediaRoutes.delete('/:id', async (req, res) => {
  const m = await findMedia(String(req.params.id), req.coupleId!);
  ensureOwner(m, req.userId!);
  await Promise.all([
    Memory.updateMany({ coupleId: req.coupleId, mediaIds: m._id }, { $pull: { mediaIds: m._id } }),
    JournalEntry.updateMany({ coupleId: req.coupleId, mediaIds: m._id }, { $pull: { mediaIds: m._id } }),
  ]);
  await m.deleteOne();
  if (configured.cloudinary) {
    deleteAsset(m.cloudinaryPublicId, m.kind as 'image' | 'video').catch((e: Error) => console.warn('⚠️  Xoá file Cloudinary lỗi:', e.message));
  }
  res.json({ ok: true });
});

/** POST /media/:id/like: thả tim / bỏ tim */
mediaRoutes.post('/:id/like', async (req, res) => {
  const m = await findMedia(String(req.params.id), req.coupleId!);
  const me = new Types.ObjectId(req.userId);
  const liked = m.likedBy.some((u) => String(u) === req.userId);
  const updated = await Media.findByIdAndUpdate(m._id, liked ? { $pull: { likedBy: me } } : { $addToSet: { likedBy: me } }, { returnDocument: 'after' });
  res.json({ media: publicMedia(updated!, req.userId!, { full: true }) });
});

const commentSchema = z.object({ text: z.string().trim().min(1, 'Bình luận trống').max(500, 'Bình luận tối đa 500 ký tự') });

/** POST /media/:id/comments */
mediaRoutes.post('/:id/comments', async (req, res) => {
  const { text } = parseBody(commentSchema, req);
  const m = await findMedia(String(req.params.id), req.coupleId!);
  const updated = await Media.findByIdAndUpdate(m._id, { $push: { comments: { userId: req.userId, text } } }, { returnDocument: 'after' });
  res.status(201).json({ media: publicMedia(updated!, req.userId!, { full: true }) });
});

/** DELETE /media/:id/comments/:commentId: chỉ người viết bình luận */
mediaRoutes.delete('/:id/comments/:commentId', async (req, res) => {
  const m = await findMedia(String(req.params.id), req.coupleId!);
  const c = m.comments.find((x) => String(x._id) === req.params.commentId);
  if (!c) throw new HttpError(404, 'Không tìm thấy bình luận');
  if (String(c.userId) !== req.userId) throw new HttpError(403, 'Chỉ người viết mới xoá được bình luận');
  const updated = await Media.findByIdAndUpdate(m._id, { $pull: { comments: { _id: c._id } } }, { returnDocument: 'after' });
  res.json({ media: publicMedia(updated!, req.userId!, { full: true }) });
});
