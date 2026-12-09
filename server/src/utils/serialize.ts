/** Chọn những thông tin được phép gửi về app (không bao giờ gửi mật khẩu, mã thông báo) */
import type { HydratedDocument } from 'mongoose';
import type { CoupleDoc, UserDoc } from '../models/index.js';

export function publicUser(u: HydratedDocument<UserDoc>, opts: { self?: boolean } = {}) {
  return {
    id: String(u._id),
    displayName: u.displayName,
    avatarUrl: u.avatarUrl ?? null,
    birthday: u.birthday ?? null,
    interests: u.interests ?? [],
    ...(opts.self
      ? { email: u.email, coupleId: u.coupleId ? String(u.coupleId) : null, settings: u.settings }
      : {}),
  };
}

export function publicCouple(c: HydratedDocument<CoupleDoc>) {
  return {
    id: String(c._id),
    startDate: c.startDate ?? null,
    nickname: c.nickname ?? null,
    coverPhotoUrl: c.coverPhotoUrl ?? null,
    points: c.points,
    level: c.level,
    unlockedThemes: c.unlockedThemes,
    status: c.status,
  };
}
