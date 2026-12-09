/**
 * Ghi "hoạt động gần đây" (bước 2.8) và báo cho người kia bằng thông báo đẩy.
 * Lỗi gửi thông báo không bao giờ làm hỏng việc chính.
 */
import type { Types } from 'mongoose';
import { Activity } from '../models/index.js';
import { sendPushToUser, type PushKind } from './push.js';

type ActivityType =
  | 'answered_question' | 'set_mood' | 'sent_message' | 'sent_letter' | 'opened_letter'
  | 'submitted_challenge' | 'approved_challenge' | 'uploaded_media' | 'added_memory'
  | 'finished_game' | 'watered_garden' | 'opened_gift' | 'level_up' | 'badge_unlocked';

export async function logActivity(input: {
  coupleId: string;
  actorId: string;
  type: ActivityType;
  summary: string;
  refId?: Types.ObjectId;
}) {
  await Activity.create(input);
}

export function notify(
  userId: string,
  kind: PushKind,
  title: string,
  body: string,
  data: Record<string, unknown> = {},
) {
  sendPushToUser(userId, kind, title, body, data).catch((e: Error) =>
    console.warn('⚠️  Gửi thông báo lỗi:', e.message),
  );
}
