/**
 * Nhật ký tình yêu (bước 4.4): bài viết dài, cả hai cùng đọc; chỉ người viết được sửa/xoá.
 */
import { Router } from 'express';
import { z } from 'zod';
import { JournalEntry, Media } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { mediaFields, mediaInputSchema, publicMedia, verifyMediaInput } from '../utils/media.js';
import { logActivity, notify } from '../services/activity.js';
import { trackQuest } from '../services/quests.js';

export const journalRoutes = Router();
journalRoutes.use(requireAuth, requireCouple);

type EntryDoc = InstanceType<typeof JournalEntry>;

async function view(entries: EntryDoc[], userId: string, full: boolean) {
  const media = await Media.find({ _id: { $in: entries.flatMap((e) => e.mediaIds) } });
  const map = new Map(media.map((m) => [String(m._id), m]));
  return entries.map((e) => ({
    id: String(e._id),
    title: e.title,
    // Danh sách chỉ gửi đoạn đầu cho nhẹ
    body: full ? e.body : e.body.slice(0, 200),
    truncated: !full && e.body.length > 200,
    authorId: String(e.authorId),
    mine: String(e.authorId) === userId,
    media: e.mediaIds.map((id) => map.get(String(id))).filter((m) => m !== undefined).map((m) => publicMedia(m, userId)),
    createdAt: e.get('createdAt') as Date,
    updatedAt: e.get('updatedAt') as Date,
  }));
}

const entrySchema = z.object({
  title: z.string().trim().min(1, 'Hãy đặt tiêu đề').max(120, 'Tiêu đề tối đa 120 ký tự'),
  body: z.string().trim().min(1, 'Bài viết chưa có nội dung').max(20000, 'Bài viết tối đa 20.000 ký tự'),
  photos: z.array(mediaInputSchema).max(5, 'Tối đa 5 ảnh mỗi bài').optional(),
});

const listQuery = z.object({ before: z.coerce.date().optional(), limit: z.coerce.number().int().min(1).max(50).default(20) });

/** GET /journal: các bài viết, mới nhất trước */
journalRoutes.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, 'Tham số không hợp lệ');
  const { before, limit } = parsed.data;
  const list = await JournalEntry.find({ coupleId: req.coupleId, ...(before ? { createdAt: { $lt: before } } : {}) })
    .sort({ createdAt: -1 })
    .limit(limit + 1);
  const page = list.slice(0, limit);
  res.json({ items: await view(page, req.userId!, false), nextBefore: list.length > limit ? page[page.length - 1].get('createdAt') : null });
});

/** POST /journal */
journalRoutes.post('/', async (req, res) => {
  const body = parseBody(entrySchema, req);
  const mediaIds = [];
  for (const p of body.photos ?? []) {
    const f = await verifyMediaInput(p, req.coupleId!);
    const m = await Media.create({ coupleId: req.coupleId, uploadedBy: req.userId, ...mediaFields(f), takenAt: f.takenAt ?? new Date(), origin: 'journal', inAlbum: true });
    mediaIds.push(m._id);
  }
  const e = await JournalEntry.create({ coupleId: req.coupleId, authorId: req.userId, title: body.title, body: body.body, mediaIds });
  await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'added_memory', refId: e._id, summary: `đã viết nhật ký "${e.title}"` });
  await trackQuest(req.userId!, req.coupleId!, 'write_journal');
  notify(req.partnerId!, 'messages', 'Nhật ký mới 📖', `Người ấy vừa viết "${e.title}"`, { screen: 'journal' });
  const [v] = await view([e], req.userId!, true);
  res.status(201).json({ entry: v });
});

async function findEntry(id: string, coupleId: string) {
  const e = await JournalEntry.findOne({ _id: id, coupleId }).catch(() => null);
  if (!e) throw new HttpError(404, 'Không tìm thấy bài viết');
  return e;
}

/** GET /journal/:id: đọc trọn bài */
journalRoutes.get('/:id', async (req, res) => {
  const e = await findEntry(String(req.params.id), req.coupleId!);
  const [v] = await view([e], req.userId!, true);
  res.json({ entry: v });
});

/** PATCH /journal/:id: chỉ người viết */
journalRoutes.patch('/:id', async (req, res) => {
  const body = parseBody(entrySchema.omit({ photos: true }).partial(), req);
  const e = await findEntry(String(req.params.id), req.coupleId!);
  if (String(e.authorId) !== req.userId) throw new HttpError(403, 'Chỉ người viết mới sửa được bài này');
  e.set(body);
  await e.save();
  const [v] = await view([e], req.userId!, true);
  res.json({ entry: v });
});

/** DELETE /journal/:id: chỉ người viết */
journalRoutes.delete('/:id', async (req, res) => {
  const e = await findEntry(String(req.params.id), req.coupleId!);
  if (String(e.authorId) !== req.userId) throw new HttpError(403, 'Chỉ người viết mới xoá được bài này');
  await e.deleteOne();
  res.json({ ok: true });
});
