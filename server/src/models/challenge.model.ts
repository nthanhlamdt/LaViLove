import { Schema, model } from 'mongoose';

export const CHALLENGE_CATEGORIES = ['care', 'understanding', 'creative', 'date', 'photo', 'cooking', 'explore'] as const;

/** Ngân hàng thử thách */
const challengeSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: { type: String, required: true, enum: CHALLENGE_CATEGORIES },
    points: { type: Number, default: 20, min: 0 },
    source: { type: String, enum: ['seed', 'ai', 'custom'], default: 'seed' },
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', default: null, index: true },
    active: { type: Boolean, default: true },
    // together: hai người cùng làm, mỗi người nộp phần của mình; solo: thử thách riêng một người làm; any: dùng được cả hai kiểu
    mode: { type: String, enum: ['together', 'solo', 'any'], default: 'any' },
  },
  { timestamps: true },
);

export const Challenge = model('Challenge', challengeSchema);

/** Chuỗi thử thách 7 ngày / 30 ngày */
const challengeSeriesSchema = new Schema(
  {
    title: { type: String, required: true },
    description: String,
    lengthDays: { type: Number, required: true, enum: [7, 30] },
    challengeIds: [{ type: Schema.Types.ObjectId, ref: 'Challenge' }], // theo thứ tự từng ngày
    bonusPoints: { type: Number, default: 100 },
  },
  { timestamps: true },
);

export const ChallengeSeries = model('ChallengeSeries', challengeSeriesSchema);

/** Một thử thách mà cặp đôi đang làm */
const coupleChallengeSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    challengeId: { type: Schema.Types.ObjectId, ref: 'Challenge', required: true },
    day: String, // ngày được giao (thử thách mỗi ngày)
    seriesId: { type: Schema.Types.ObjectId, ref: 'ChallengeSeries' },
    seriesStep: Number,
    /**
     * couple: một người nộp ảnh, người kia duyệt (chuỗi thử thách)
     * together: thử thách chung, cả hai đều phải nộp phần của mình mới hoàn thành
     * personal: thử thách riêng của assignee, người kia duyệt
     */
    kind: { type: String, enum: ['couple', 'together', 'personal'], default: 'couple' },
    assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    parts: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        mediaId: { type: Schema.Types.ObjectId, ref: 'Media', required: true },
        note: { type: String, maxlength: 300 },
        at: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    status: {
      type: String,
      enum: ['in_progress', 'pending_review', 'completed', 'rejected'],
      default: 'in_progress',
    },
    proofMediaId: { type: Schema.Types.ObjectId, ref: 'Media' }, // ảnh bắt buộc khi nộp
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    submittedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' }, // phải là người còn lại
    reviewedAt: Date,
    reviewNote: { type: String, maxlength: 300 }, // lời nhắn khi "chưa đạt"
  },
  { timestamps: true },
);
coupleChallengeSchema.index({ coupleId: 1, status: 1 });
// Mỗi ngày: một thử thách chung + một thử thách riêng cho mỗi người; mỗi bước chuỗi chỉ một bản
coupleChallengeSchema.index({ coupleId: 1, day: 1, seriesId: 1, seriesStep: 1, kind: 1, assignee: 1 }, { unique: true });

export const CoupleChallenge = model('CoupleChallenge', coupleChallengeSchema);

/** Lịch sử cộng điểm */
const pointLogSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    amount: { type: Number, required: true },
    reason: {
      type: String,
      required: true,
      enum: ['daily_question', 'challenge', 'series_bonus', 'game', 'garden', 'gift', 'badge', 'quest', 'teamwork', 'streak_bonus'],
    },
    refId: Schema.Types.ObjectId,
  },
  { timestamps: true },
);
pointLogSchema.index({ coupleId: 1, createdAt: -1 });

export const PointLog = model('PointLog', pointLogSchema);

/** Định nghĩa huy hiệu */
const badgeSchema = new Schema({
  key: { type: String, required: true, unique: true }, // vd "first-challenge"
  title: { type: String, required: true },
  description: String,
  iconUrl: String,
  emoji: String, // biểu tượng hiển thị trên app
  // Điều kiện mở, ví dụ { type: 'challenges_completed', count: 1 }
  condition: { type: { type: String, required: true }, count: { type: Number, default: 1 } },
});

export const Badge = model('Badge', badgeSchema);

/** Huy hiệu cặp đôi đã mở */
const coupleBadgeSchema = new Schema({
  coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
  badgeKey: { type: String, required: true },
  unlockedAt: { type: Date, default: Date.now },
  seenBy: [{ type: Schema.Types.ObjectId, ref: 'User' }], // ai đã xem hiệu ứng mở huy hiệu
});
coupleBadgeSchema.index({ coupleId: 1, badgeKey: 1 }, { unique: true });

export const CoupleBadge = model('CoupleBadge', coupleBadgeSchema);
