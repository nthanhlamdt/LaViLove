/**
 * Ảnh/video: kiểm tra file tải lên và tạo link ảnh thu nhỏ từ link Cloudinary.
 */
import { z } from 'zod';
import { env, configured } from '../config/env.js';
import { HttpError } from './http.js';
import { describeAsset } from '../services/cloudinary.js';
import { readExif } from './exif.js';
import type { Media } from '../models/index.js';

export const VIDEO_MAX_SECONDS = 60;
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024;

/** File app vừa tải lên Cloudinary */
export const mediaInputSchema = z.object({
  kind: z.enum(['image', 'video']).default('image'),
  url: z.string().url().startsWith('https://res.cloudinary.com/', 'Ảnh/video phải tải qua app'),
  publicId: z.string().min(1).max(300),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  durationSec: z.number().nonnegative().optional(),
  bytes: z.number().int().nonnegative().optional(),
  // App tự đọc từ EXIF của ảnh (nếu có); máy chủ cũng tự đọc lại từ Cloudinary khi thiếu
  takenAt: z.coerce.date().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  placeName: z.string().trim().max(120).nullable().optional(),
});
export type MediaInput = z.infer<typeof mediaInputSchema>;

/**
 * Kiểm tra file: phải nằm trong thư mục của cặp đôi; video tối đa 60 giây / 100 MB.
 * Có khoá Cloudinary thì hỏi thẳng Cloudinary độ dài và dung lượng thật (không tin số app gửi lên).
 */
export async function verifyMediaInput(input: MediaInput, coupleId: string): Promise<MediaInput> {
  if (!input.publicId.startsWith(`${env.CLOUDINARY_FOLDER}/couples/${coupleId}/`)) {
    throw new HttpError(400, 'File không thuộc không gian của hai bạn');
  }
  let checked = input;
  if (configured.cloudinary) {
    const real = await describeAsset(input.publicId, input.kind).catch(() => null);
    if (!real) throw new HttpError(400, 'Không tìm thấy file trên kho lưu trữ, thử tải lại nhé');
    checked = { ...input, width: real.width, height: real.height, bytes: real.bytes, durationSec: real.duration ?? input.durationSec };
    // App không đọc được ngày/vị trí (ví dụ file từ Google Drive) → đọc EXIF Cloudinary giữ lại
    const exif = readExif(real.metadata);
    if (!checked.takenAt && exif.takenAt) checked.takenAt = exif.takenAt;
    if ((checked.lat == null || checked.lng == null) && exif.lat !== null && exif.lng !== null) {
      checked.lat = exif.lat;
      checked.lng = exif.lng;
    }
  }
  if (checked.takenAt && checked.takenAt.getTime() > Date.now() + 86_400_000) checked.takenAt = undefined;
  if (checked.kind === 'video') {
    if (checked.durationSec === undefined) throw new HttpError(400, 'Thiếu độ dài video');
    if (checked.durationSec > VIDEO_MAX_SECONDS + 0.5) {
      throw new HttpError(400, `Video dài ${Math.round(checked.durationSec)} giây. Video tối đa ${VIDEO_MAX_SECONDS} giây nhé!`);
    }
  }
  if (checked.bytes !== undefined && checked.bytes > VIDEO_MAX_BYTES) {
    throw new HttpError(400, 'File lớn hơn 100 MB, hãy chọn file nhỏ hơn nhé');
  }
  return checked;
}

/** Chèn biến đổi Cloudinary vào link, ví dụ ".../upload/c_fill,w_400/..." */
function transform(url: string, t: string) {
  return url.replace('/upload/', `/upload/${t}/`);
}

/** Ảnh thu nhỏ vuông cho lưới album (video thì lấy khung hình đầu) */
export function thumbUrl(url: string, kind: string, size = 400) {
  const t = `c_fill,w_${size},h_${size},q_auto,f_auto`;
  if (kind === 'video') return transform(url, `so_0,${t}`).replace(/\.[a-z0-9]+$/i, '.jpg');
  return transform(url, t);
}

type MediaDoc = InstanceType<typeof Media>;

/** Các trường lưu vào database từ một file đã kiểm tra */
export function mediaFields(f: MediaInput) {
  const hasCoords = f.lat != null && f.lng != null;
  return {
    kind: f.kind, url: f.url, cloudinaryPublicId: f.publicId, width: f.width, height: f.height,
    durationSec: f.durationSec, bytes: f.bytes,
    ...(hasCoords ? { location: { type: 'Point' as const, coordinates: [f.lng!, f.lat!] } } : {}),
    ...(f.placeName ? { placeName: f.placeName } : {}),
  };
}

/** Gói ảnh/video để gửi về app */
export function publicMedia(m: MediaDoc, userId: string, opts: { full?: boolean } = {}) {
  return {
    id: String(m._id),
    kind: m.kind,
    url: m.url,
    thumbUrl: thumbUrl(m.url, m.kind),
    posterUrl: m.kind === 'video' ? thumbUrl(m.url, 'video', 900) : null,
    width: m.width ?? null,
    height: m.height ?? null,
    durationSec: m.durationSec ?? null,
    caption: m.caption ?? null,
    takenAt: m.takenAt ?? m.get('createdAt'),
    origin: m.origin,
    place: m.placeName || m.location?.coordinates?.length
      ? { name: m.placeName ?? null, lat: m.location?.coordinates?.[1] ?? null, lng: m.location?.coordinates?.[0] ?? null }
      : null,
    uploadedBy: String(m.uploadedBy),
    mine: String(m.uploadedBy) === userId,
    likeCount: m.likedBy.length,
    likedByMe: m.likedBy.some((u) => String(u) === userId),
    commentCount: m.comments.length,
    ...(opts.full
      ? {
          comments: m.comments.map((c) => ({
            id: String(c._id),
            userId: String(c.userId),
            mine: String(c.userId) === userId,
            text: c.text,
            createdAt: c.get('createdAt') as Date,
          })),
        }
      : {}),
  };
}
