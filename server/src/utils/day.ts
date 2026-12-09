import { env } from '../config/env.js';

/** Trả về ngày dạng "2026-12-09" theo giờ Việt Nam (hoặc APP_TIMEZONE) */
export function todayKey(date: Date = new Date()): string {
  // Định dạng en-CA cho ra đúng kiểu YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: env.APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** "2026-12-09" → "9/12/2026" */
export function formatDayVi(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return `${d}/${m}/${y}`;
}
