import { Schema, model, type InferSchemaType } from 'mongoose';

/** Người dùng */
const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Mật khẩu đã mã hoá (bcrypt). Không bao giờ trả về cho app (select: false).
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 40 },
    avatarUrl: String,
    birthday: Date,
    interests: { type: [String], default: [] },
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', default: null, index: true },
    // Mã nhận thông báo của từng điện thoại (một người có thể có nhiều máy)
    pushTokens: { type: [String], default: [] },
    settings: {
      theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
      colorPack: { type: String, default: 'cotton-candy' },
      moodSharedByDefault: { type: Boolean, default: true },
      notifications: {
        messages: { type: Boolean, default: true },
        dailyQuestion: { type: Boolean, default: true },
        challenges: { type: Boolean, default: true },
        games: { type: Boolean, default: true },
        dates: { type: Boolean, default: true },
        morningTime: { type: String, default: '07:30' }, // giờ chào buổi sáng
        eveningTime: { type: String, default: '22:00' },
      },
    },
  },
  { timestamps: true },
);

export const User = model('User', userSchema);
export type UserDoc = InferSchemaType<typeof userSchema>;

/** Mã ghép đôi 6 ký tự, hết hạn sau 24 giờ */
const pairCodeSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, minlength: 6, maxlength: 6 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
// MongoDB tự xoá mã đã hết hạn
pairCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PairCode = model('PairCode', pairCodeSchema);
