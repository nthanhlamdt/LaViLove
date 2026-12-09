/**
 * Chọn ảnh từ thư viện và tải thẳng lên Cloudinary bằng chữ ký do máy chủ cấp.
 */
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { api, ApiError } from './api';

type Signature = { uploadUrl: string; apiKey: string; timestamp: number; folder: string; signature: string };

/** Trả về link ảnh trên Cloudinary, hoặc null nếu người dùng huỷ */
export async function pickAndUploadImage(purpose: 'avatar' | 'couple', aspect: [number, number] = [1, 1]) {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new ApiError('Bạn cần cho phép app truy cập thư viện ảnh', 0);

  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 0.8, // nén nhẹ cho nhanh và tiết kiệm dung lượng miễn phí
  });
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
  const data = (await res.json().catch(() => ({}))) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) throw new ApiError(data.error?.message ?? 'Tải ảnh lên thất bại', res.status);
  return data.secure_url;
}
