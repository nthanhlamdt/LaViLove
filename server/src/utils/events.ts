/**
 * Tính số ngày yêu và các kỷ niệm sắp tới, theo giờ Việt Nam.
 */
import { todayKey } from './day.js';

const DAY = 86_400_000;

/** "2026-12-09" → số ngày kể từ mốc 1970, để trừ nhau cho dễ */
function dayNumber(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

function keyOf(date: Date) {
  return todayKey(date);
}

/** Số ngày đã bên nhau (ngày bắt đầu tính là ngày 1) */
export function daysTogether(startDate: Date | null | undefined, today = todayKey()) {
  if (!startDate) return null;
  return dayNumber(today) - dayNumber(keyOf(startDate)) + 1;
}

export type UpcomingEvent = {
  kind: 'milestone' | 'anniversary_year' | 'birthday' | 'custom';
  title: string;
  date: string; // YYYY-MM-DD
  daysLeft: number;
  refId?: string;
};

/** Lần tới của một ngày lặp hằng năm (sinh nhật, kỷ niệm) */
function nextYearly(date: Date, today: string) {
  const [, m, d] = keyOf(date).split('-').map(Number);
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    // 29/2 vào năm không nhuận thì tính 28/2
    const dd = m === 2 && d === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 28 : d;
    const key = `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    if (dayNumber(key) >= dayNumber(today)) return { key, year: y };
  }
  return null;
}

function keyFromDayNumber(n: number) {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

export function upcomingEvents(input: {
  startDate?: Date | null;
  members: { displayName: string; birthday?: Date | null }[];
  anniversaries: { _id: unknown; title: string; date: Date; repeatsYearly?: boolean | null }[];
  today?: string;
  limit?: number;
}): UpcomingEvent[] {
  const today = input.today ?? todayKey();
  const t = dayNumber(today);
  const events: UpcomingEvent[] = [];

  if (input.startDate) {
    const start = dayNumber(keyOf(input.startDate));
    const together = t - start + 1;
    // Mốc tròn trăm ngày tiếp theo (100, 200, 300...)
    const nextHundred = Math.max(100, Math.ceil(together / 100) * 100);
    const milestoneDay = start + nextHundred - 1;
    events.push({ kind: 'milestone', title: `${nextHundred} ngày bên nhau`, date: keyFromDayNumber(milestoneDay), daysLeft: milestoneDay - t });

    const yearly = nextYearly(input.startDate, today);
    const years = yearly ? yearly.year - Number(keyOf(input.startDate).slice(0, 4)) : 0;
    if (yearly && years >= 1) {
      events.push({ kind: 'anniversary_year', title: `Kỷ niệm ${years} năm yêu nhau`, date: yearly.key, daysLeft: dayNumber(yearly.key) - t });
    }
  }

  for (const m of input.members) {
    if (!m.birthday) continue;
    const next = nextYearly(m.birthday, today);
    if (next) events.push({ kind: 'birthday', title: `Sinh nhật ${m.displayName}`, date: next.key, daysLeft: dayNumber(next.key) - t });
  }

  for (const a of input.anniversaries) {
    const key = a.repeatsYearly ? nextYearly(a.date, today)?.key : keyOf(a.date);
    if (!key || dayNumber(key) < t) continue;
    events.push({ kind: 'custom', title: a.title, date: key, daysLeft: dayNumber(key) - t, refId: String(a._id) });
  }

  return events.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, input.limit ?? 5);
}
