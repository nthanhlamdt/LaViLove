/**
 * Chọn hoặc chụp ảnh/video rồi tải thẳng lên Cloudinary bằng chữ ký do máy chủ cấp.
 * Khoá bí mật của Cloudinary chỉ nằm trên máy chủ.
 * Video: tối đa 60 giây và 100 MB (giới hạn gói miễn phí), kiểm tra ngay trên máy trước khi tải.
 */
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { api, ApiError } from './api';
import { readExif } from './exif';
import { placeNameFor } from './places';

type Signature = { uploadUrl: string; apiKey: string; timestamp: number; folder: string; signature: string };

export const VIDEO_MAX_SECONDS = 60;
export const MAX_BYTES = 100 * 1024 * 1024;

/** File đã tải lên, đúng dạng máy chủ cần */
export type UploadedMedia = {
  kind: 'image' | 'video';
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  durationSec?: number;
  bytes?: number;
  /** Đọc từ EXIF của ảnh (nếu có) */
  takenAt?: string;
  lat?: number | null;
  lng?: number | null;
  placeName?: string | null;
};
export type UploadedPhoto = UploadedMedia;

type Options = {
  purpose: 'avatar' | 'couple';
  source?: 'library' | 'camera';
  aspect?: [number, number];
  /** false = giữ nguyên khung ảnh */
  crop?: boolean;
  /** cho chọn cả video (album, khoảnh khắc) */
  allowVideo?: boolean;
  /** gọi khi bắt đầu tải lên (sau khi người dùng đã chọn xong) */
  onUploadStart?: () => void;
};

/** Chọn/chụp và tải lên; trả về thông tin file, hoặc null nếu người dùng huỷ */
export async function pickAndUploadMedia({
  purpose, source = 'library', aspect = [1, 1], crop = true, allowVideo = false, onUploadStart,
}: Options): Promise<UploadedMedia | null> {
  const camera = source === 'camera' && Platform.OS !== 'web';
  const perm = camera
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new ApiError(camera ? 'Bạn cần cho phép app dùng máy ảnh' : 'Bạn cần cho phép app truy cập thư viện ảnh', 0);
  }

  const opts: ImagePicker.ImagePickerOptions = {
    exif: purpose === 'couple',
    mediaTypes: allowVideo ? ['images', 'videos'] : ['images'],
    allowsEditing: crop && !allowVideo,
    ...(crop && !allowVideo ? { aspect } : {}),
    quality: 0.7, // nén cho nhanh và tiết kiệm dung lượng miễn phí
    videoMaxDuration: VIDEO_MAX_SECONDS, // quay video tự dừng ở 60 giây
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
  };
  const picked = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];
  const kind: 'image' | 'video' = asset.type === 'video' ? 'video' : 'image';

  // Kiểm tra trước khi tải để không tốn mạng (máy chủ vẫn kiểm tra lại)
  if (kind === 'video' && asset.duration && asset.duration / 1000 > VIDEO_MAX_SECONDS + 0.5) {
    throw new ApiError(`Video dài ${Math.round(asset.duration / 1000)} giây. Video tối đa ${VIDEO_MAX_SECONDS} giây nhé!`, 0);
  }
  if (asset.fileSize && asset.fileSize > MAX_BYTES) {
    throw new ApiError('File lớn hơn 100 MB, hãy chọn file nhỏ hơn nhé', 0);
  }

  onUploadStart?.();
  const sig = await api<Signature>('/uploads/signature', { body: { kind, purpose } });

  const form = new FormData();
  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(asset.uri)).blob());
  } else {
    // React Native cần dạng { uri, name, type } để gửi file
    const name = asset.fileName ?? (kind === 'video' ? 'video.mp4' : 'photo.jpg');
    const type = asset.mimeType ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg');
    form.append('file', { uri: asset.uri, name, type } as unknown as Blob);
  }
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('folder', sig.folder);
  if ((sig as Signature & { mediaMetadata?: string }).mediaMetadata) form.append('media_metadata', 'true');
  form.append('signature', sig.signature);

  const res = await fetch(sig.uploadUrl, { method: 'POST', body: form });
  const data = (await res.json().catch(() => ({}))) as {
    secure_url?: string; public_id?: string; width?: number; height?: number; duration?: number; bytes?: number;
    error?: { message?: string };
  };
  if (!res.ok || !data.secure_url || !data.public_id) throw new ApiError(data.error?.message ?? 'Tải lên thất bại', res.status);
  return {
    kind,
    url: data.secure_url,
    publicId: data.public_id,
    width: data.width,
    height: data.height,
    durationSec: kind === 'video' ? data.duration ?? (asset.duration ? asset.duration / 1000 : undefined) : undefined,
    bytes: data.bytes,
    // Ảnh của cặp đôi: kèm ngày + nơi chụp (ảnh đại diện thì không cần)
    ...(purpose === 'couple' ? await withPlace(asset.exif, (data as { image_metadata?: Record<string, unknown> }).image_metadata) : {}),
  };
}

/** Ngày + nơi chụp của một ảnh đơn lẻ */
async function withPlace(exif: Record<string, unknown> | null | undefined, cloud?: Record<string, unknown>) {
  const a = readExif(exif);
  const b = readExif(cloud);
  const lat = a.lat ?? b.lat;
  const lng = a.lng ?? b.lng;
  const takenAt = a.takenAt ?? b.takenAt;
  return {
    takenAt: takenAt?.toISOString(),
    lat, lng,
    placeName: lat !== null && lng !== null ? await placeNameFor(lat, lng).catch(() => null) : null,
  };
}

/** Một file đã chọn, chờ tải lên */
type Picked = { uri: string; kind: 'image' | 'video'; name: string; mime: string; size?: number; durationSec?: number; exif?: Record<string, unknown> | null };

/** Tải 1 file lên Cloudinary bằng chữ ký của máy chủ */
async function uploadOne(f: Picked): Promise<UploadedMedia> {
  if (f.kind === 'video' && f.durationSec && f.durationSec > VIDEO_MAX_SECONDS + 0.5) {
    throw new ApiError(`Video dài ${Math.round(f.durationSec)} giây. Video tối đa ${VIDEO_MAX_SECONDS} giây nhé!`, 0);
  }
  if (f.size && f.size > MAX_BYTES) throw new ApiError('File lớn hơn 100 MB, hãy chọn file nhỏ hơn nhé', 0);
  const sig = await api<Signature & { mediaMetadata?: string }>('/uploads/signature', { body: { kind: f.kind, purpose: 'couple' } });
  const form = new FormData();
  if (Platform.OS === 'web') form.append('file', await (await fetch(f.uri)).blob());
  else form.append('file', { uri: f.uri, name: f.name, type: f.mime } as unknown as Blob);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('folder', sig.folder);
  if (sig.mediaMetadata) form.append('media_metadata', sig.mediaMetadata);
  form.append('signature', sig.signature);
  const res = await fetch(sig.uploadUrl, { method: 'POST', body: form });
  const data = (await res.json().catch(() => ({}))) as {
    secure_url?: string; public_id?: string; width?: number; height?: number; duration?: number; bytes?: number;
    image_metadata?: Record<string, unknown>; error?: { message?: string };
  };
  if (!res.ok || !data.secure_url || !data.public_id) throw new ApiError(data.error?.message ?? 'Tải lên thất bại', res.status);

  // Ngày + nơi chụp: ưu tiên EXIF điện thoại đọc được, không có thì dùng EXIF Cloudinary đọc từ file (ví dụ file Google Drive)
  let meta = readExif(f.exif);
  if (!meta.takenAt || meta.lat === null) {
    const cloud = readExif(data.image_metadata);
    meta = { takenAt: meta.takenAt ?? cloud.takenAt, lat: meta.lat ?? cloud.lat, lng: meta.lng ?? cloud.lng };
  }
  const placeName = meta.lat !== null && meta.lng !== null ? await placeNameFor(meta.lat, meta.lng).catch(() => null) : null;
  return {
    kind: f.kind,
    url: data.secure_url,
    publicId: data.public_id,
    width: data.width,
    height: data.height,
    durationSec: f.kind === 'video' ? data.duration ?? f.durationSec : undefined,
    bytes: data.bytes,
    takenAt: meta.takenAt?.toISOString(),
    lat: meta.lat,
    lng: meta.lng,
    placeName,
  };
}

/**
 * Chọn NHIỀU ảnh/video rồi tải lên lần lượt.
 * - source "library": thư viện ảnh của điện thoại (có cả Google Photos trên Android)
 * - source "files": trình chọn tệp của máy (Google Drive, iCloud Drive, thư mục Tải về...)
 * Trả về các file đã tải và các file lỗi (để báo lại), hoặc null nếu người dùng huỷ.
 */
export async function pickAndUploadMany({ source, onProgress }: {
  source: 'library' | 'files';
  onProgress?: (done: number, total: number) => void;
}): Promise<{ uploaded: UploadedMedia[]; failed: string[] } | null> {
  let picked: Picked[] = [];
  if (source === 'library') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new ApiError('Bạn cần cho phép app truy cập thư viện ảnh', 0);
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: 30,
      exif: true, // để đọc ngày chụp và vị trí
      quality: 0.8,
      videoMaxDuration: VIDEO_MAX_SECONDS,
    });
    if (r.canceled) return null;
    picked = r.assets.map((a) => ({
      uri: a.uri,
      kind: a.type === 'video' ? 'video' : 'image',
      name: a.fileName ?? (a.type === 'video' ? 'video.mp4' : 'photo.jpg'),
      mime: a.mimeType ?? (a.type === 'video' ? 'video/mp4' : 'image/jpeg'),
      size: a.fileSize,
      durationSec: a.duration ? a.duration / 1000 : undefined,
      exif: a.exif,
    }));
  } else {
    const r = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'video/*'], multiple: true, copyToCacheDirectory: true });
    if (r.canceled) return null;
    picked = r.assets.slice(0, 30).map((a) => ({
      uri: a.uri,
      kind: a.mimeType?.startsWith('video/') ? 'video' : 'image',
      name: a.name,
      mime: a.mimeType ?? 'image/jpeg',
      size: a.size,
    }));
  }

  const uploaded: UploadedMedia[] = [];
  const failed: string[] = [];
  onProgress?.(0, picked.length);
  for (const [i, f] of picked.entries()) {
    try {
      uploaded.push(await uploadOne(f));
    } catch (e) {
      failed.push(`${f.name}: ${(e as Error).message}`);
    }
    onProgress?.(i + 1, picked.length);
  }
  return { uploaded, failed };
}

/** Chỉ ảnh (ảnh thử thách, ảnh đại diện...) */
export function pickAndUploadPhoto(opts: Omit<Options, 'allowVideo'>) {
  return pickAndUploadMedia({ ...opts, allowVideo: false });
}

/** Giữ cho các màn cũ (ảnh đại diện, ảnh đôi): trả về link ảnh, hoặc null nếu huỷ */
export async function pickAndUploadImage(purpose: 'avatar' | 'couple', aspect: [number, number] = [1, 1]) {
  const photo = await pickAndUploadPhoto({ purpose, aspect });
  return photo?.url ?? null;
}
