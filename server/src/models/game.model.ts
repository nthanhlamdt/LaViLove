import { Schema, model } from 'mongoose';

export const GAME_TYPES = [
  'guess_answer', 'who_knows_better', 'this_or_that', 'true_false',
  'similarity_quiz', 'love_wheel', 'situation', 'memory_test',
] as const;

const gameItemSchema = new Schema(
  {
    prompt: { type: String, required: true },
    options: [String], // để trống nếu là câu trả lời tự do
    aboutUserId: { type: Schema.Types.ObjectId, ref: 'User' }, // câu hỏi về ai (trò đoán ý)
    correct: { type: Number }, // đáp án đúng đã biết trước (thử thách ghi nhớ), không gửi cho app trước khi trả lời
  },
  { _id: false },
);

const playerAnswersSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    answers: [Schema.Types.Mixed], // theo thứ tự các câu
    finishedAt: Date,
  },
  { _id: false },
);

/** Một ván chơi lần lượt: mỗi người chơi lúc rảnh, xong cả hai thì có kết quả */
const gameSessionSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    type: { type: String, required: true, enum: GAME_TYPES },
    startedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [gameItemSchema], default: [] },
    players: { type: [playerAnswersSchema], default: [] },
    status: { type: String, enum: ['waiting', 'finished'], default: 'waiting' },
    result: {
      similarityPercent: Number,
      scores: [{ userId: { type: Schema.Types.ObjectId, ref: 'User' }, correct: Number }],
    },
    pointsAwarded: { type: Number, default: 0 },
    // Vòng quay câu hỏi: các ô trên vòng quay và ô đã trúng
    wheel: { type: [String], default: undefined },
    wheelIndex: Number,
  },
  { timestamps: true },
);
gameSessionSchema.index({ coupleId: 1, createdAt: -1 });

export const GameSession = model('GameSession', gameSessionSchema);
