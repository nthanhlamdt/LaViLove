/**
 * Đọc ngày chụp và vị trí GPS từ EXIF mà thư viện ảnh trả về.
 * iPhone trả EXIF lồng nhau ({Exif}, {GPS}); Android trả phẳng (DateTimeOriginal, GPSLatitude...).
 */
type Exif = Record<string, unknown> | null | undefined;

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    // "21/1,1/1,4332/100" hoặc "21.0287"
    const parts = v.split(',').map((p) => {
      const [a, b] = p.trim().split('/').map(Number);
      return b ? a / b : a;
    });
    if (parts.every((p) => Number.isFinite(p))) return parts.length >= 2 ? parts[0] + (parts[1] ?? 0) / 60 + (parts[2] ?? 0) / 3600 : parts[0];
  }
  return null;
}

function withRef(v: number | null, ref: unknown) {
  if (v === null) return null;
  const r = String(ref ?? '').toUpperCase();
  return (r.startsWith('S') || r.startsWith('W')) && v > 0 ? -v : v;
}

/** "2024:02:14 10:05:00" → Date (coi là giờ Việt Nam nếu ảnh không ghi múi giờ) */
function exifDate(v: unknown, offset: unknown): Date | null {
  if (typeof v !== 'string') return null;
  const m = v.match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const tz = typeof offset === 'string' && /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : '+07:00';
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? '00'}${tz}`);
  return Number.isNaN(d.getTime()) || d.getFullYear() < 1990 || d.getTime() > Date.now() + 86_400_000 ? null : d;
}

export function readExif(exif: Exif): { takenAt: Date | null; lat: number | null; lng: number | null } {
  if (!exif) return { takenAt: null, lat: null, lng: null };
  const e = { ...(exif['{Exif}'] as object | undefined), ...exif } as Record<string, unknown>;
  const gps = (exif['{GPS}'] as Record<string, unknown> | undefined) ?? {};
  const takenAt = exifDate(e.DateTimeOriginal ?? e.DateTimeDigitized ?? e.DateTime, e.OffsetTimeOriginal ?? e.OffsetTime);
  const lat = withRef(num(e.GPSLatitude ?? gps.Latitude), e.GPSLatitudeRef ?? gps.LatitudeRef);
  const lng = withRef(num(e.GPSLongitude ?? gps.Longitude), e.GPSLongitudeRef ?? gps.LongitudeRef);
  const ok = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return { takenAt, lat: ok ? lat : null, lng: ok ? lng : null };
}
