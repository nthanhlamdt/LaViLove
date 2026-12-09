/**
 * Việc chạy định kỳ mỗi phút trên máy chủ:
 * - Nhắc buổi hẹn trước giờ hẹn (bước 6.1)
 * - Lời chào buổi sáng / tối theo giờ mỗi người tự đặt (bước 9.1)
 * - Xoá hẳn dữ liệu cặp đôi đã ngắt kết nối quá 30 ngày (bước 9.4)
 * Máy chủ miễn phí có thể "ngủ", nên lời nhắc có thể đến muộn vài phút khi máy chủ vừa thức dậy.
 */
import { env } from '../config/env.js';
import { Couple, DateEvent, User } from '../models/index.js';
import { notify } from './activity.js';
import { purgeCouple } from './purge.js';

/** Giờ:phút hiện tại theo giờ Việt Nam, ví dụ "07:30" */
function nowHHmm() {
  return new Intl.DateTimeFormat('en-GB', { timeZone: env.APP_TIMEZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
}

export async function remindDates() {
  const now = Date.now();
  // Buổi hẹn trong 7 ngày tới, chưa nhắc
  const due = await DateEvent.find({ reminderSentAt: null, startsAt: { $gt: new Date(now - 60 * 60_000), $lt: new Date(now + 7 * 86_400_000) } });
  let sent = 0;
  for (const d of due) {
    if (d.startsAt.getTime() - d.remindMinutesBefore * 60_000 > now) continue;
    // Đánh dấu trước để hai máy chủ (hoặc hai lần chạy) không nhắc trùng
    const claimed = await DateEvent.updateOne({ _id: d._id, reminderSentAt: null }, { $set: { reminderSentAt: new Date() } });
    if (!claimed.modifiedCount) continue;
    const couple = await Couple.findById(d.coupleId).select('members status');
    if (couple?.status !== 'active') continue;
    const mins = Math.max(0, Math.round((d.startsAt.getTime() - now) / 60_000));
    const when = mins >= 120 ? `còn ${Math.round(mins / 60)} giờ nữa` : mins > 0 ? `còn ${mins} phút nữa` : 'đến giờ rồi';
    for (const m of couple.members) notify(String(m), 'dates', `Sắp tới buổi hẹn 💕`, `${d.title}: ${when}${d.placeName ? ` · ${d.placeName}` : ''}`, { screen: 'plans' });
    sent++;
  }
  return sent;
}

const GREETING = {
  morning: { title: 'Chào buổi sáng ☀️', body: 'Gửi người ấy một lời chào buổi sáng nhé!' },
  evening: { title: 'Chúc ngủ ngon 🌙', body: 'Trước khi ngủ, gửi người ấy một lời chúc ngủ ngon nhé!' },
};

let lastGreetingMinute = '';
export async function sendGreetings() {
  const hhmm = nowHHmm();
  if (hhmm === lastGreetingMinute) return 0;
  lastGreetingMinute = hhmm;
  let sent = 0;
  for (const [field, g] of [['morningTime', GREETING.morning], ['eveningTime', GREETING.evening]] as const) {
    const users = await User.find({ coupleId: { $ne: null }, [`settings.notifications.${field}`]: hhmm }).select('_id');
    for (const u of users) {
      notify(String(u._id), 'messages', g.title, g.body, { screen: 'messages' });
      sent++;
    }
  }
  return sent;
}

export async function purgeExpiredCouples() {
  const expired = await Couple.find({ status: 'disconnected', deleteAfter: { $lt: new Date() } }).select('_id');
  for (const c of expired) await purgeCouple(String(c._id));
  return expired.length;
}

export function startScheduler() {
  const tick = () => {
    Promise.all([remindDates(), sendGreetings(), purgeExpiredCouples()]).catch((e: Error) => console.warn('⚠️  Việc định kỳ lỗi:', e.message));
  };
  tick();
  return setInterval(tick, 60_000);
}
