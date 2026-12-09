import { Schema, model } from 'mongoose';

/** Ngân hàng câu hỏi */
const questionSchema = new Schema(
  {
    text: { type: String, required: true, trim: true },
    topic: { type: String, default: 'general' }, // ky-niem, uoc-mo, tuoi-tho, tuong-lai...
    source: { type: String, enum: ['seed', 'ai', 'custom'], default: 'seed' },
    // Câu do AI tạo hoặc cặp đôi tự thêm thì chỉ cặp đó thấy
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', default: null, index: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Question = model('Question', questionSchema);

/** Câu hỏi của một ngày cho một cặp đôi, kèm câu trả lời của từng người */
const answerSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 2000 },
    answeredAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const dailyQuestionSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    day: { type: String, required: true }, // "2026-12-09" theo giờ Việt Nam
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    answers: { type: [answerSchema], default: [] },
    revealedAt: Date, // lúc cả hai cùng trả lời xong
  },
  { timestamps: true },
);
dailyQuestionSchema.index({ coupleId: 1, day: 1 }, { unique: true });

export const DailyQuestion = model('DailyQuestion', dailyQuestionSchema);

/** Tâm trạng mỗi ngày */
const moodSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true },
    mood: { type: String, required: true, enum: ['happy', 'loved', 'calm', 'tired', 'sad', 'angry', 'excited'] },
    note: { type: String, maxlength: 300 },
    shared: { type: Boolean, default: true }, // false = chỉ mình tôi thấy
  },
  { timestamps: true },
);
moodSchema.index({ userId: 1, day: 1 }, { unique: true });

export const Mood = model('Mood', moodSchema);

/** Lời nhắn nhanh: yêu thương, chào sáng/tối, ôm, hôn */
const messageSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, required: true, enum: ['love', 'good_morning', 'good_night', 'hug', 'kiss'] },
    text: { type: String, maxlength: 500 },
    seenAt: Date,
  },
  { timestamps: true },
);
messageSchema.index({ coupleId: 1, createdAt: -1 });

export const Message = model('Message', messageSchema);

/** Thư hẹn giờ / thư gửi tương lai */
const letterSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, maxlength: 80 },
    body: { type: String, required: true, maxlength: 10000 },
    opensAt: { type: Date, required: true }, // trước ngày này người nhận chỉ thấy phong bì khoá
    openedAt: Date,
  },
  { timestamps: true },
);

export const Letter = model('Letter', letterSchema);
