import { Schema, model } from 'mongoose';

/** Buổi hẹn trên lịch chung */
const dateEventSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 80 },
    startsAt: { type: Date, required: true },
    placeName: String,
    note: { type: String, maxlength: 1000 },
    remindMinutesBefore: { type: Number, default: 60 },
    reminderSentAt: Date,
  },
  { timestamps: true },
);
dateEventSchema.index({ coupleId: 1, startsAt: 1 });

export const DateEvent = model('DateEvent', dateEventSchema);

/** Danh sách muốn làm: quán, món, phim, mục tiêu */
const wishlistItemSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, required: true, enum: ['place', 'food', 'movie', 'goal'] },
    title: { type: String, required: true, maxlength: 120 },
    note: { type: String, maxlength: 500 },
    doneAt: Date,
    memoryId: { type: Schema.Types.ObjectId, ref: 'Memory' }, // khoảnh khắc tạo ra khi "đã làm"
  },
  { timestamps: true },
);

export const WishlistItem = model('WishlistItem', wishlistItemSchema);

/** Chuyến du lịch */
const tripSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 80 },
    destination: String,
    startDate: Date,
    endDate: Date,
    checklist: [
      {
        text: { type: String, required: true },
        done: { type: Boolean, default: false },
        doneBy: { type: Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true },
);

export const Trip = model('Trip', tripSchema);
