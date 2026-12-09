/** Lưu ảnh/video của album về thư viện ảnh điện thoại (bước 9.3) */
import { Linking, Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import { ApiError } from './api';

export async function saveToPhone(url: string) {
  if (Platform.OS === 'web') {
    await Linking.openURL(url); // trình duyệt tự tải về
    return;
  }
  const perm = await MediaLibrary.requestPermissionsAsync(true);
  if (!perm.granted) throw new ApiError('Bạn cần cho phép app lưu vào thư viện ảnh', 0);
  const dir = new Directory(Paths.cache, 'downloads');
  if (!dir.exists) dir.create({ intermediates: true });
  const file = await File.downloadFileAsync(url, dir, { idempotent: true });
  try {
    await MediaLibrary.saveToLibraryAsync(file.uri);
  } finally {
    try { file.delete(); } catch { /* bỏ qua */ }
  }
}
