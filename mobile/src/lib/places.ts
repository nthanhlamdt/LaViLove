/**
 * Đặt tên nơi chụp từ toạ độ (ví dụ "Đà Lạt"), làm ngay trên điện thoại bằng dịch vụ bản đồ của máy.
 * Dùng tên cấp thành phố để gom ảnh theo nơi chốn. Nhớ kết quả theo ô ~1 km để đỡ hỏi lại.
 */
import { Platform } from 'react-native';
import * as Location from 'expo-location';

const cache = new Map<string, string | null>();
let allowed: boolean | null = null;

export async function placeNameFor(lat: number, lng: number): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  if (cache.has(key)) return cache.get(key)!;
  if (allowed === null) {
    const perm = await Location.getForegroundPermissionsAsync().catch(() => null);
    allowed = perm?.granted ?? false;
    if (!allowed) allowed = (await Location.requestForegroundPermissionsAsync().catch(() => null))?.granted ?? false;
  }
  if (!allowed) return null;
  const [addr] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }).catch(() => []);
  const name = (addr?.city || addr?.subregion || addr?.region || addr?.district || null)?.replace(/^(Thành phố|Tỉnh|TP\.?)\s+/i, '').slice(0, 120) ?? null;
  cache.set(key, name);
  return name;
}
