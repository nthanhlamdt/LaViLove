import { Schema, model, type InferSchemaType } from 'mongoose';

/** Cặp đôi: không gian chung của hai người */
const coupleSchema = new Schema(
  {
    members: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      validate: { validator: (v: unknown[]) => v.length === 2, message: 'Một cặp đôi phải có đúng 2 người' },
      index: true,
    },
    startDate: Date, // ngày bắt đầu yêu
    coverPhotoUrl: String, // ảnh đôi
    nickname: { type: String, trim: true, maxlength: 40 }, // ví dụ "Cún & Mèo"
    points: { type: Number, default: 0, min: 0 },
    level: { type: Number, default: 1, min: 1 },
    unlockedThemes: { type: [String], default: ['cotton-candy'] },
    // Chuỗi "đồng lòng": số ngày liên tiếp CẢ HAI cùng hoàn thành nhiệm vụ trong ngày
    streak: {
      current: { type: Number, default: 0 },
      best: { type: Number, default: 0 },
      lastDay: { type: String, default: null },
    },
    status: { type: String, enum: ['active', 'disconnected'], default: 'active' },
    disconnectedAt: Date,
    deleteAfter: Date, // ngắt kết nối + 30 ngày
  },
  { timestamps: true },
);

export const Couple = model('Couple', coupleSchema);
export type CoupleDoc = InferSchemaType<typeof coupleSchema>;

/** Ngày kỷ niệm, sinh nhật, ngày đặc biệt */
const anniversarySchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 60 },
    date: { type: Date, required: true },
    repeatsYearly: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Anniversary = model('Anniversary', anniversarySchema);

/** Hoạt động gần đây: "Người ấy vừa trả lời câu hỏi hôm nay" */
const activitySchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'answered_question', 'set_mood', 'sent_message', 'sent_letter', 'opened_letter',
        'submitted_challenge', 'approved_challenge', 'uploaded_media', 'added_memory',
        'finished_game', 'watered_garden', 'opened_gift', 'level_up', 'badge_unlocked',
      ],
    },
    refId: Schema.Types.ObjectId, // id của thứ liên quan (câu hỏi, ảnh...)
    summary: String,
  },
  { timestamps: true },
);
activitySchema.index({ coupleId: 1, createdAt: -1 });

export const Activity = model('Activity', activitySchema);
