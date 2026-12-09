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
import { mediaFields, mediaInputSchema, publicMedia, thumbUrl, verifyMediaInput } from '../utils/media.js';
import { deleteAsset } from '../services/cloudinary.js';
import { logActivity } from '../services/activity.js';
import { trackQuest } from '../services/quests.js';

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
  place: z.string().trim().max(120).optional(),
});

/** GET /media?month=2026-12&before=ISO: lưới album, mới nhất trước */
mediaRoutes.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Tham số không hợp lệ');
  const { month, before, limit, place } = parsed.data;
  const takenAt: { $gte?: Date; $lt?: Date } = month ? monthRange(month) : {};
  // Trang sau: chỉ lấy ảnh cũ hơn ảnh cuối của trang trước
  if (before && (!takenAt.$lt || before < takenAt.$lt)) takenAt.$lt = before;

  const list = await Media.find({
    coupleId: req.coupleId,
    inAlbum: true,
    origin: { $ne: 'avatar' },
    ...(place ? { placeName: place } : {}),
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
});

/** POST /media: đăng ảnh/video vào album */
mediaRoutes.post('/', async (req, res) => {
  const body = parseBody(createSchema, req);
  const file = await verifyMediaInput(body, req.coupleId!);
  const m = await Media.create({
    coupleId: req.coupleId, uploadedBy: req.userId, ...mediaFields(file),
    caption: body.caption || undefined, takenAt: file.takenAt ?? new Date(), origin: 'album', inAlbum: true,
  });
  await logActivity({
    coupleId: req.coupleId!, actorId: req.userId!, type: 'uploaded_media', refId: m._id,
    summary: file.kind === 'video' ? 'đã đăng một video vào album' : 'đã đăng một ảnh vào album',
  });
  await trackQuest(req.userId!, req.coupleId!, 'upload_media');
  res.status(201).json({ media: publicMedia(m, req.userId!, { full: true }) });
});

const batchSchema = z.object({
  items: z.array(mediaInputSchema).min(1, 'Chưa chọn ảnh nào').max(30, 'Mỗi lần nhập tối đa 30 ảnh/video'),
});

/**
 * POST /media/batch: nhập nhiều ảnh/video một lúc (từ thư viện điện thoại hoặc Google Drive).
 * Ngày chụp và nơi chụp lấy từ EXIF của từng ảnh; ảnh nào lỗi thì bỏ qua, báo lại cho app.
 */
mediaRoutes.post('/batch', async (req, res) => {
  const { items } = parseBody(batchSchema, req);
  const created: InstanceType<typeof Media>[] = [];
  const failed: { publicId: string; error: string }[] = [];
  const detected = { withDate: 0, withPlace: 0 };
  for (const it of items) {
    try {
      const f = await verifyMediaInput(it, req.coupleId!);
      if (f.takenAt) detected.withDate++;
      if (f.lat != null && f.lng != null) detected.withPlace++;
      created.push(await Media.create({ coupleId: req.coupleId, uploadedBy: req.userId, ...mediaFields(f), takenAt: f.takenAt ?? new Date(), origin: 'album', inAlbum: true }));
    } catch (e) {
      failed.push({ publicId: it.publicId, error: (e as Error).message });
    }
  }
  if (created.length) {
    await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'uploaded_media', refId: created[0]._id, summary: `đã đăng ${created.length} ảnh/video vào album` });
    await trackQuest(req.userId!, req.coupleId!, 'upload_media');
  }
  res.status(created.length ? 201 : 400).json({
    items: created.map((m) => publicMedia(m, req.userId!)),
    failed,
    detected,
  });
});

/** GET /media/places: ảnh nhóm theo nơi chụp ("Đà Lạt · 24 ảnh") */
mediaRoutes.get('/places', async (req, res) => {
  const rows = await Media.aggregate<{ _id: string; count: number; lastAt: Date; url: string; kind: string; lng: number | null; lat: number | null }>([
    { $match: { coupleId: new Types.ObjectId(req.coupleId), inAlbum: true, origin: { $ne: 'avatar' }, placeName: { $nin: [null, ''] } } },
    { $sort: { takenAt: -1 } },
    {
      $group: {
        _id: '$placeName', count: { $sum: 1 }, lastAt: { $first: '$takenAt' }, url: { $first: '$url' }, kind: { $first: '$kind' },
        lng: { $avg: { $arrayElemAt: ['$location.coordinates', 0] } }, lat: { $avg: { $arrayElemAt: ['$location.coordinates', 1] } },
      },
    },
    { $sort: { count: -1, lastAt: -1 } },
    { $limit: 50 },
  ]);
  res.json({ places: rows.map((r) => ({ name: r._id, count: r.count, lastAt: r.lastAt, coverUrl: thumbUrl(r.url, r.kind), lat: r.lat, lng: r.lng })) });
});

/** GET /media/map: ảnh có toạ độ, để hiện trên bản đồ */
mediaRoutes.get('/map', async (req, res) => {
  const list = await Media.find({ coupleId: req.coupleId, inAlbum: true, 'location.coordinates.0': { $exists: true } }).sort({ takenAt: -1 }).limit(300);
  res.json({ items: list.map((m) => publicMedia(m, req.userId!)) });
});

/** GET /media/random: một kỷ niệm ngẫu nhiên */
mediaRoutes.get('/random', async (req, res) => {
  const [m] = await Media.aggregate<{ _id: Types.ObjectId }>([
    { $match: { coupleId: new Types.ObjectId(req.coupleId), inAlbum: true, origin: { $ne: 'avatar' } } },
    { $sample: { size: 1 } },
  ]);
  const doc = m ? await Media.findById(m._id) : null;
  res.json({ media: doc ? publicMedia(doc, req.userId!) : null });
});

/**
 * GET /media/suggestions: gợi ý tạo khoảnh khắc từ những ngày có nhiều ảnh
 * (mà các ảnh đó chưa nằm trong khoảnh khắc nào).
 */
mediaRoutes.get('/suggestions', async (req, res) => {
  const used = await Memory.distinct('mediaIds', { coupleId: req.coupleId });
  const rows = await Media.aggregate<{ _id: string; ids: Types.ObjectId[]; urls: string[]; kinds: string[]; places: (string | null)[]; coords: number[][] }>([
    { $match: { coupleId: new Types.ObjectId(req.coupleId), inAlbum: true, origin: 'album', _id: { $nin: used } } },
    { $sort: { takenAt: 1 } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$takenAt', timezone: env.APP_TIMEZONE } },
        ids: { $push: '$_id' }, urls: { $push: '$url' }, kinds: { $push: '$kind' }, places: { $push: '$placeName' }, coords: { $push: '$location.coordinates' },
      },
    },
    { $match: { 'ids.2': { $exists: true } } }, // từ 3 ảnh trở lên
    { $sort: { _id: -1 } },
    { $limit: 6 },
  ]);
  res.json({
    suggestions: rows.map((r) => {
      // Nơi xuất hiện nhiều nhất trong ngày
      const counts = new Map<string, number>();
      for (const p of r.places) if (p) counts.set(p, (counts.get(p) ?? 0) + 1);
      const placeName = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      const c = r.coords.find((x) => Array.isArray(x) && x.length === 2) ?? null;
      return {
        day: r._id,
        count: r.ids.length,
        placeName,
        lat: c ? c[1] : null,
        lng: c ? c[0] : null,
        mediaIds: r.ids.slice(0, 10).map(String),
        covers: r.urls.slice(0, 4).map((u, i) => thumbUrl(u, r.kinds[i], 200)),
      };
    }),
  });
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
  // Tên nơi chụp (app tự đặt từ toạ độ, hoặc người đăng sửa)
  placeName: z.string().trim().max(120).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
}).refine((p) => (p.lat === undefined) === (p.lng === undefined) && (p.lat === null) === (p.lng === null), 'Toạ độ thiếu kinh độ hoặc vĩ độ');

/** PATCH /media/:id: sửa chú thích, ngày chụp (chỉ người đăng) */
mediaRoutes.patch('/:id', async (req, res) => {
  const body = parseBody(patchSchema, req);
  const m = await findMedia(String(req.params.id), req.coupleId!);
  ensureOwner(m, req.userId!);
  if (body.caption !== undefined) m.caption = body.caption || undefined;
  if (body.takenAt) m.takenAt = body.takenAt;
  if (body.placeName !== undefined) m.placeName = body.placeName || undefined;
  if (body.lat !== undefined) m.set('location', body.lat === null ? undefined : { type: 'Point', coordinates: [body.lng, body.lat] });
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
  if (!liked) await trackQuest(req.userId!, req.coupleId!, 'react_media');
  res.json({ media: publicMedia(updated!, req.userId!, { full: true }) });
});

const commentSchema = z.object({ text: z.string().trim().min(1, 'Bình luận trống').max(500, 'Bình luận tối đa 500 ký tự') });

/** POST /media/:id/comments */
mediaRoutes.post('/:id/comments', async (req, res) => {
  const { text } = parseBody(commentSchema, req);
  const m = await findMedia(String(req.params.id), req.coupleId!);
  const updated = await Media.findByIdAndUpdate(m._id, { $push: { comments: { userId: req.userId, text } } }, { returnDocument: 'after' });
  await trackQuest(req.userId!, req.coupleId!, 'react_media');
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
