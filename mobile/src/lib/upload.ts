/**
 * Chọn hoặc chụp ảnh rồi tải thẳng lên Cloudinary bằng chữ ký do máy chủ cấp.
 * Khoá bí mật của Cloudinary chỉ nằm trên máy chủ.
 */
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { api, ApiError } from './api';

type Signature = { uploadUrl: string; apiKey: string; timestamp: number; folder: string; signature: string };

export type UploadedPhoto = { url: string; publicId: string; width?: number; height?: number };

type Options = {
  purpose: 'avatar' | 'couple';
  source?: 'library' | 'camera';
  aspect?: [number, number];
  /** false = giữ nguyên khung ảnh (ảnh thử thách) */
  crop?: boolean;
};

/** Chọn/chụp ảnh và tải lên; trả về thông tin ảnh, hoặc null nếu người dùng huỷ */
export async function pickAndUploadPhoto({ purpose, source = 'library', aspect = [1, 1], crop = true }: Options): Promise<UploadedPhoto | null> {
  const camera = source === 'camera' && Platform.OS !== 'web';
  const perm = camera
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new ApiError(camera ? 'Bạn cần cho phép app dùng máy ảnh' : 'Bạn cần cho phép app truy cập thư viện ảnh', 0);
  }

  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: crop,
    ...(crop ? { aspect } : {}),
    quality: 0.7, // nén cho nhanh và tiết kiệm dung lượng miễn phí
  };
  const picked = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];

  const sig = await api<Signature>('/uploads/signature', { body: { kind: 'image', purpose } });

  const form = new FormData();
  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(asset.uri)).blob());
  } else {
    // React Native cần dạng { uri, name, type } để gửi file
    form.append('file', { uri: asset.uri, name: asset.fileName ?? 'photo.jpg', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
  }
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('folder', sig.folder);
  form.append('signature', sig.signature);

  const res = await fetch(sig.uploadUrl, { method: 'POST', body: form });
  const data = (await res.json().catch(() => ({}))) as {
    secure_url?: string; public_id?: string; width?: number; height?: number; error?: { message?: string };
  };
  if (!res.ok || !data.secure_url || !data.public_id) throw new ApiError(data.error?.message ?? 'Tải ảnh lên thất bại', res.status);
  return { url: data.secure_url, publicId: data.public_id, width: data.width, height: data.height };
}

/** Giữ cho các màn cũ (ảnh đại diện, ảnh đôi): trả về link ảnh, hoặc null nếu huỷ */
export async function pickAndUploadImage(purpose: 'avatar' | 'couple', aspect: [number, number] = [1, 1]) {
  const photo = await pickAndUploadPhoto({ purpose, aspect });
  return photo?.url ?? null;
}
