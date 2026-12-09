/** "2027-03-08" hoặc ngày ISO → "08/03/2027" (theo giờ trên điện thoại) */
export function formatDay(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  const date = new Date(value);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

/** "vừa xong", "5 phút trước", "3 giờ trước", "hôm qua", "12/03/2027" */
export function timeAgo(value: string, now = Date.now()) {
  const diff = Math.max(0, now - new Date(value).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'vừa xong';
  if (min < 60) return `${min} phút trước`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'hôm qua';
  if (days < 7) return `${days} ngày trước`;
  return formatDay(value);
}

/** Ngày giờ đầy đủ: "08:30, 12/03/2027" */
export function formatDateTime(value: string) {
  const d = new Date(value);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}, ${formatDay(value)}`;
}
