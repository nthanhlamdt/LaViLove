/**
 * Xoá hẳn mọi dữ liệu của một cặp đôi (sau 30 ngày ngắt kết nối, bước 9.4).
 * Ảnh/video trên Cloudinary cũng bị xoá (nếu đã cấu hình).
 */
import {
  Activity, AiSummary, AiUsage, Anniversary, Challenge, Couple, CoupleBadge, CoupleChallenge, CoupleItem, DailyQuestion, DateEvent,
  GameSession, Garden, JournalEntry, Letter, Media, Memory, Message, Mood, PointLog, Question, QuestBoard, Trip, User, WishlistItem,
} from '../models/index.js';
import { configured, env } from '../config/env.js';
import { v2 as cloudinary } from 'cloudinary';

export async function purgeCouple(coupleId: string) {
  const filter = { coupleId };
  await Promise.all(
    [Activity, AiSummary, AiUsage, Anniversary, CoupleBadge, CoupleChallenge, CoupleItem, DailyQuestion, DateEvent, GameSession, Garden,
      JournalEntry, Letter, Media, Memory, Message, Mood, PointLog, QuestBoard, Trip, WishlistItem]
      .map((M) => (M as unknown as { deleteMany: (f: object) => Promise<unknown> }).deleteMany(filter)),
  );
  // Câu hỏi/thử thách riêng do AI tạo cho cặp này
  await Promise.all([Question.deleteMany(filter), Challenge.deleteMany(filter)]);
  await User.updateMany({ coupleId }, { $set: { coupleId: null } });
  await Couple.deleteOne({ _id: coupleId });
  if (configured.cloudinary) {
    const prefix = `${env.CLOUDINARY_FOLDER}/couples/${coupleId}/`;
    for (const type of ['image', 'video'] as const) {
      await cloudinary.api.delete_resources_by_prefix(prefix, { resource_type: type }).catch(() => undefined);
    }
  }
}
