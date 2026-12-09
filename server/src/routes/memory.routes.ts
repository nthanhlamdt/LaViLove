/**
 * Khoảnh khắc + dòng thời gian (bước 4.3), bản đồ nơi đã đi (bước 4.5), ngày này năm xưa (bước 4.6).
 * Chỉ người tạo được sửa/xoá khoảnh khắc (mục 5 của plan.md).
 */
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { Challenge, CoupleChallenge, Letter, Media, Memory, WishlistItem } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { env } from '../config/env.js';
import { todayKey } from '../utils/day.js';
import { mediaFields, mediaInputSchema, publicMedia, verifyMediaInput } from '../utils/media.js';
import { logActivity } from '../services/activity.js';
import { trackQuest } from '../services/quests.js';

export const memoryRoutes = Router();
memoryRoutes.use(requireAuth, requireCouple);

type MemoryDoc = InstanceType<typeof Memory>;
type MediaDoc = InstanceType<typeof Media>;

/** "2025-06-14" → 0 giờ ngày đó theo giờ Việt Nam */
function dayToDate(day: string) {
  return new Date(`${day}T00:00:00+07:00`);
}

function publicMemory(m: MemoryDoc, media: Map<string, MediaDoc>, userId: string) {
  const coords = m.place?.location?.coordinates;
  return {
    id: String(m._id),
    title: m.title,
    description: m.description ?? null,
    day: todayKey(m.date),
    createdBy: String(m.createdBy),
    mine: String(m.createdBy) === userId,
    media: m.mediaIds.map((id) => media.get(String(id))).filter((x) => x !== undefined).map((x) => publicMedia(x, userId)),
    place: m.place?.name || coords?.length
      ? { name: m.place?.name ?? null, lat: coords?.[1] ?? null, lng: coords?.[0] ?? null }
      : null,
    createdAt: m.get('createdAt') as Date,
  };
}

async function withMedia(list: MemoryDoc[], userId: string) {
  const ids = list.flatMap((m) => m.mediaIds);
  const media = await Media.find({ _id: { $in: ids } });
  const map = new Map(media.map((x) => [String(x._id), x]));
  return list.map((m) => publicMemory(m, map, userId));
}

const placeSchema = z.object({
  name: z.string().trim().max(120, 'Tên địa điểm tối đa 120 ký tự').nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
}).refine((p) => (p.lat == null) === (p.lng == null), 'Toạ độ thiếu kinh độ hoặc vĩ độ');

const memorySchema = z.object({
  title: z.string().trim().min(1, 'Hãy đặt tiêu đề cho khoảnh khắc').max(80, 'Tiêu đề tối đa 80 ký tự'),
  description: z.string().trim().max(2000, 'Mô tả tối đa 2000 ký tự').nullable().optional(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ').refine((d) => d <= todayKey(), 'Ngày không thể ở tương lai'),
  place: placeSchema.nullable().optional(),
  photos: z.array(mediaInputSchema).max(10, 'Tối đa 10 ảnh/video mỗi khoảnh khắc').optional(),
  // Ảnh đã có sẵn trong album (ví dụ tạo khoảnh khắc từ gợi ý)
  mediaIds: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).max(10).optional(),
  // Tạo từ một mục "muốn làm" đã làm xong (bước 6.2)
  wishlistItemId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
});

/** Chỉ nhận ảnh trong album của chính cặp đôi */
async function albumMediaIds(ids: string[] | undefined, coupleId: string) {
  if (!ids?.length) return [];
  const found = await Media.find({ _id: { $in: ids }, coupleId, inAlbum: true }).select('_id');
  if (found.length !== new Set(ids).size) throw new HttpError(400, 'Có ảnh không thuộc album của hai bạn');
  return found.map((m) => m._id);
}

/** Chuyển địa điểm từ app sang dạng lưu trong database (GeoJSON là [kinh độ, vĩ độ]) */
function toPlace(p: z.infer<typeof placeSchema> | null | undefined) {
  if (!p || (!p.name && p.lat == null)) return undefined;
  return {
    name: p.name || undefined,
    ...(p.lat != null && p.lng != null ? { location: { type: 'Point' as const, coordinates: [p.lng, p.lat] } } : {}),
  };
}

/** Tạo ảnh/video đính kèm khoảnh khắc (cũng hiện trong album chung) */
async function createMedia(photos: z.infer<typeof mediaInputSchema>[] | undefined, coupleId: string, userId: string, takenAt: Date) {
  const ids: Types.ObjectId[] = [];
  for (const p of photos ?? []) {
    const f = await verifyMediaInput(p, coupleId);
    // Ảnh có ngày chụp thật (EXIF) thì giữ, không thì lấy ngày của khoảnh khắc
    const m = await Media.create({ coupleId, uploadedBy: userId, ...mediaFields(f), takenAt: f.takenAt ?? takenAt, origin: 'memory', inAlbum: true });
    ids.push(m._id);
  }
  return ids;
}

/** POST /memories: thêm khoảnh khắc (có thể là ngày cũ) */
memoryRoutes.post('/', async (req, res) => {
  const body = parseBody(memorySchema, req);
  const date = dayToDate(body.day);
  const existing = await albumMediaIds(body.mediaIds, req.coupleId!);
  if (existing.length + (body.photos?.length ?? 0) > 10) throw new HttpError(400, 'Tối đa 10 ảnh/video mỗi khoảnh khắc');
  const mediaIds = [...existing, ...(await createMedia(body.photos, req.coupleId!, req.userId!, date))];
  const m = await Memory.create({
    coupleId: req.coupleId, createdBy: req.userId, title: body.title, description: body.description || undefined,
    date, mediaIds, place: toPlace(body.place),
  });
  await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'added_memory', refId: m._id, summary: `đã thêm khoảnh khắc "${m.title}"` });
  await trackQuest(req.userId!, req.coupleId!, 'add_memory');
  if (body.wishlistItemId) await WishlistItem.updateOne({ _id: body.wishlistItemId, coupleId: req.coupleId }, { $set: { memoryId: m._id, doneAt: new Date() } });
  const [v] = await withMedia([m], req.userId!);
  res.status(201).json({ memory: v });
});

/** GET /memories/places: các khoảnh khắc có toạ độ, để cắm ghim trên bản đồ */
memoryRoutes.get('/places', async (req, res) => {
  const list = await Memory.find({ coupleId: req.coupleId, 'place.location.coordinates.0': { $exists: true } }).sort({ date: -1 });
  res.json({ places: await withMedia(list, req.userId!) });
});

/** GET /memories/on-this-day: khoảnh khắc cùng ngày tháng ở các năm trước */
memoryRoutes.get('/on-this-day', async (req, res) => {
  res.json({ items: await onThisDay(req.coupleId!, req.userId!) });
});

export async function onThisDay(coupleId: string, userId: string) {
  const today = todayKey();
  const list = await Memory.aggregate<{ _id: Types.ObjectId }>([
    { $match: { coupleId: new Types.ObjectId(coupleId), date: { $lt: dayToDate(`${today.slice(0, 4)}-01-01`) } } },
    { $addFields: { md: { $dateToString: { format: '%m-%d', date: '$date', timezone: env.APP_TIMEZONE } } } },
    { $match: { md: today.slice(5) } },
    { $sort: { date: -1 } },
    { $project: { _id: 1 } },
  ]);
  const docs = await Memory.find({ _id: { $in: list.map((x) => x._id) } }).sort({ date: -1 });
  const views = await withMedia(docs, userId);
  return views.map((v) => ({ ...v, yearsAgo: Number(today.slice(0, 4)) - Number(v.day.slice(0, 4)) }));
}

const timelineQuery = z.object({
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/**
 * GET /memories/timeline: dòng thời gian gồm khoảnh khắc, thử thách đã hoàn thành, thư đã mở,
 * xếp theo ngày, mới nhất trước.
 */
memoryRoutes.get('/timeline', async (req, res) => {
  const parsed = timelineQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, 'Tham số không hợp lệ');
  const { before, limit } = parsed.data;
  const lt = before ? { $lt: before } : { $exists: true };

  const [memories, challenges, letters] = await Promise.all([
    Memory.find({ coupleId: req.coupleId, date: lt }).sort({ date: -1 }).limit(limit),
    CoupleChallenge.find({ coupleId: req.coupleId, status: 'completed', reviewedAt: lt }).sort({ reviewedAt: -1 }).limit(limit),
    Letter.find({ coupleId: req.coupleId, openedAt: lt }).sort({ openedAt: -1 }).limit(limit),
  ]);
  const [memViews, chDocs, proofs] = await Promise.all([
    withMedia(memories, req.userId!),
    Challenge.find({ _id: { $in: challenges.map((c) => c.challengeId) } }),
    Media.find({ _id: { $in: challenges.map((c) => c.proofMediaId).filter(Boolean) } }),
  ]);
  const chById = new Map(chDocs.map((c) => [String(c._id), c]));
  const proofById = new Map(proofs.map((p) => [String(p._id), p]));

  const items = [
    ...memories.map((m, i) => ({ type: 'memory' as const, at: m.date, memory: memViews[i] })),
    ...challenges.map((c) => {
      const proof = c.proofMediaId ? proofById.get(String(c.proofMediaId)) : undefined;
      return {
        type: 'challenge' as const,
        at: c.reviewedAt!,
        challenge: { id: String(c._id), title: chById.get(String(c.challengeId))?.title ?? 'Thử thách', photo: proof ? publicMedia(proof, req.userId!) : null },
      };
    }),
    ...letters.map((l) => ({
      type: 'letter' as const,
      at: l.openedAt!,
      // Chỉ tiêu đề, không gửi nội dung thư lên dòng thời gian
      letter: { id: String(l._id), title: l.title ?? null, fromMe: String(l.authorId) === req.userId },
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);

  res.json({ items, nextBefore: items.length === limit ? items[items.length - 1].at : null });
});

async function findMemory(id: string, coupleId: string) {
  const m = await Memory.findOne({ _id: id, coupleId }).catch(() => null);
  if (!m) throw new HttpError(404, 'Không tìm thấy khoảnh khắc');
  return m;
}

/** GET /memories/:id */
memoryRoutes.get('/:id', async (req, res) => {
  const m = await findMemory(String(req.params.id), req.coupleId!);
  const [v] = await withMedia([m], req.userId!);
  res.json({ memory: v });
});

const patchSchema = memorySchema.partial().extend({
  removeMediaIds: z.array(z.string()).max(10).optional(),
});

/** PATCH /memories/:id: chỉ người tạo; thêm ảnh mới (photos) hoặc gỡ ảnh khỏi khoảnh khắc (removeMediaIds) */
memoryRoutes.patch('/:id', async (req, res) => {
  const body = parseBody(patchSchema, req);
  const m = await findMemory(String(req.params.id), req.coupleId!);
  if (String(m.createdBy) !== req.userId) throw new HttpError(403, 'Chỉ người tạo mới sửa được khoảnh khắc');

  if (body.title !== undefined) m.title = body.title;
  if (body.description !== undefined) m.description = body.description || undefined;
  if (body.day) m.date = dayToDate(body.day);
  if (body.place !== undefined) m.set('place', toPlace(body.place) ?? undefined);
  if (body.removeMediaIds?.length) m.mediaIds = m.mediaIds.filter((id) => !body.removeMediaIds!.includes(String(id)));
  if (body.photos?.length) {
    if (m.mediaIds.length + body.photos.length > 10) throw new HttpError(400, 'Tối đa 10 ảnh/video mỗi khoảnh khắc');
    m.mediaIds.push(...(await createMedia(body.photos, req.coupleId!, req.userId!, m.date)));
  }
  await m.save();
  const [v] = await withMedia([m], req.userId!);
  res.json({ memory: v });
});

/** DELETE /memories/:id: chỉ người tạo; ảnh vẫn giữ trong album */
memoryRoutes.delete('/:id', async (req, res) => {
  const m = await findMemory(String(req.params.id), req.coupleId!);
  if (String(m.createdBy) !== req.userId) throw new HttpError(403, 'Chỉ người tạo mới xoá được khoảnh khắc');
  await m.deleteOne();
  res.json({ ok: true });
});
