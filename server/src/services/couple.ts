/** Ngắt kết nối cặp đôi (bước 9.4): không gian chung bị khoá, dữ liệu giữ 30 ngày rồi xoá hẳn */
import { Couple, User } from '../models/index.js';
import { notify } from './activity.js';

export const KEEP_DAYS = 30;

export async function disconnectCouple(coupleId: string, byUserId: string) {
  const deleteAfter = new Date(Date.now() + KEEP_DAYS * 86_400_000);
  const couple = await Couple.findOneAndUpdate(
    { _id: coupleId, status: 'active' },
    { $set: { status: 'disconnected', disconnectedAt: new Date(), deleteAfter } },
    { returnDocument: 'after' },
  );
  if (!couple) return null;
  const partnerId = couple.members.map(String).find((m) => m !== byUserId);
  if (partnerId) {
    const me = await User.findById(byUserId).select('displayName');
    notify(partnerId, 'messages', 'Không gian chung đã bị khoá', `${me?.displayName ?? 'Người ấy'} đã ngắt kết nối. Dữ liệu được giữ ${KEEP_DAYS} ngày; ghép đôi lại bằng mã mới để khôi phục.`);
  }
  return couple;
}
