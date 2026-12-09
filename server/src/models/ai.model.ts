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

/** Bài tổng kết tháng do AI viết, lưu lại để không gọi AI nhiều lần */
const aiSummarySchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    month: { type: String, required: true }, // "2026-12"
    text: { type: String, required: true },
    highlights: [String],
  },
  { timestamps: true },
);
aiSummarySchema.index({ coupleId: 1, month: 1 }, { unique: true });

export const AiSummary = model('AiSummary', aiSummarySchema);
