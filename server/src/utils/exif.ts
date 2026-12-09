/**
 * Đọc ngày chụp và toạ độ GPS từ EXIF của ảnh.
 * EXIF có nhiều kiểu viết, ví dụ:
 *   DateTimeOriginal: "2024:02:14 10:05:00"   (giờ địa phương, không có múi giờ)
 *   GPSLatitude: 21.0287 | "21 deg 1' 43.32\" N" | "21/1, 1/1, 4332/100"
 */

/** "21 deg 1' 43.32\" N", "21,1,43.32", 21.0287 → số độ (âm nếu S/W) */
export function parseGpsCoord(value: unknown, ref?: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  let deg: number | null = null;
  if (typeof value === 'number') deg = value;
  else if (Array.isArray(value)) deg = dms(value.map(Number));
  else if (typeof value === 'string') {
    const nums = (value.match(/-?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?/g) ?? []).map((n) => {
      const [a, b] = n.split('/').map(Number);
      return b ? a / b : a;
    });
    deg = nums.length >= 2 ? dms(nums) : nums.length === 1 ? nums[0] : null;
    const dir = value.match(/[NSEW]\s*$/i)?.[0];
    if (dir) ref = dir;
  }
  if (deg === null || !Number.isFinite(deg)) return null;
  const r = String(ref ?? '').trim().toUpperCase();
  if ((r.startsWith('S') || r.startsWith('W')) && deg > 0) deg = -deg;
  return deg;
}

function dms([d = 0, m = 0, s = 0]: number[]) {
  const sign = d < 0 ? -1 : 1;
  return sign * (Math.abs(d) + m / 60 + s / 3600);
}

/** "2024:02:14 10:05:00" (+ "+07:00") → Date. Không có múi giờ thì coi là giờ Việt Nam. */
export function parseExifDate(value: unknown, offset?: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const m = value.match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) {
    const d = new Date(value); // dạng ISO (ví dụ creation_time của video)
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const tz = typeof offset === 'string' && /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : '+07:00';
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? '00'}${tz}`);
  if (Number.isNaN(d.getTime()) || d.getFullYear() < 1990 || d.getTime() > Date.now() + 86_400_000) return null;
  return d;
}

/** Lấy ngày chụp và toạ độ từ một bảng EXIF bất kỳ (Cloudinary hoặc app) */
export function readExif(meta: Record<string, unknown> | null | undefined) {
  if (!meta) return { takenAt: null, lat: null, lng: null };
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const hit = Object.keys(meta).find((x) => x.toLowerCase() === k.toLowerCase());
      if (hit && meta[hit] !== undefined && meta[hit] !== '') return meta[hit];
    }
    return undefined;
  };
  const takenAt =
    parseExifDate(pick('DateTimeOriginal', 'CreateDate', 'DateTimeDigitized', 'creation_time', 'DateTime'), pick('OffsetTimeOriginal', 'OffsetTime'));
  let lat = parseGpsCoord(pick('GPSLatitude'), pick('GPSLatitudeRef'));
  let lng = parseGpsCoord(pick('GPSLongitude'), pick('GPSLongitudeRef'));
  // Một số máy ghi GPSPosition "21.0287 105.8523" hoặc location "+21.0287+105.8523/" (video)
  if (lat === null || lng === null) {
    const pos = pick('GPSPosition', 'location', 'com.apple.quicktime.location.ISO6709');
    const nums = typeof pos === 'string' ? pos.match(/[+-]?\d+(?:\.\d+)?/g) : null;
    if (nums && nums.length >= 2) {
      lat = Number(nums[0]);
      lng = Number(nums[1]);
    }
  }
  const valid = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return { takenAt, lat: valid ? lat : null, lng: valid ? lng : null };
}
