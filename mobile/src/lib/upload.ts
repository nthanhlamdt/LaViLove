/**
 * Chọn hoặc chụp ảnh/video rồi tải thẳng lên Cloudinary bằng chữ ký do máy chủ cấp.
 * Khoá bí mật của Cloudinary chỉ nằm trên máy chủ.
 * Video: tối đa 60 giây và 100 MB (giới hạn gói miễn phí), kiểm tra ngay trên máy trước khi tải.
 */
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { api, ApiError } from './api';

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
  };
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
