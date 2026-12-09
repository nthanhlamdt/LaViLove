import { Schema, model } from 'mongoose';

/**
 * Bảng nhiệm vụ trong ngày của MỘT người: 3 việc nhỏ dùng các chức năng của app
 * (trả lời câu hỏi, gửi lời yêu thương, đăng ảnh...). Máy chủ tự đánh dấu xong khi người đó làm.
 */
const questBoardSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true },
    quests: [
      {
        key: { type: String, required: true },
        target: { type: Number, default: 1 },
        progress: { type: Number, default: 0 },
        doneAt: Date,
        _id: false,
      },
    ],
    allDoneAt: Date,
    nudgedAt: Date, // lần cuối người này nhắc người kia (giới hạn để không làm phiền)
  },
  { timestamps: true },
);
questBoardSchema.index({ userId: 1, day: 1 }, { unique: true });
questBoardSchema.index({ coupleId: 1, day: 1 });

export const QuestBoard = model('QuestBoard', questBoardSchema);
