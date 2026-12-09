import { Schema, model } from 'mongoose';

/** Đếm số lần gọi AI mỗi ngày của mỗi cặp, để không vượt hạn mức */
const aiUsageSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    day: { type: String, required: true },
    count: { type: Number, default: 0 },
    tokens: { type: Number, default: 0 },
  },
  { timestamps: true },
);
aiUsageSchema.index({ coupleId: 1, day: 1 }, { unique: true });

export const AiUsage = model('AiUsage', aiUsageSchema);
