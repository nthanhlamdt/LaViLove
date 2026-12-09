import { Schema, model } from 'mongoose';

/** Khu vườn tình yêu: mỗi cặp đôi một khu vườn */
const gardenSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, unique: true },
    stage: { type: Number, default: 1, min: 1, max: 5 }, // giai đoạn của cây
    growth: { type: Number, default: 0, min: 0 }, // điểm lớn trong giai đoạn hiện tại
    lastWatered: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        day: { type: String, required: true }, // mỗi người tưới 1 lần/ngày
      },
    ],
    lastGiftDay: String, // hộp quà mở 1 lần/ngày
    // Hộp quà: mỗi người mở 1 lần/ngày
    giftDays: [{ userId: { type: Schema.Types.ObjectId, ref: 'User' }, day: String, _id: false }],
    placedItems: [
      {
        itemKey: { type: String, required: true },
        x: Number,
        y: Number,
      },
    ],
  },
  { timestamps: true },
);

export const Garden = model('Garden', gardenSchema);

/** Định nghĩa vật phẩm trang trí */
const itemSchema = new Schema({
  key: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  imageUrl: String,
  rarity: { type: String, enum: ['common', 'rare', 'epic'], default: 'common' },
});

export const Item = model('Item', itemSchema);

/** Vật phẩm cặp đôi đang có */
const coupleItemSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    itemKey: { type: String, required: true },
    quantity: { type: Number, default: 1, min: 0 },
  },
  { timestamps: true },
);
coupleItemSchema.index({ coupleId: 1, itemKey: 1 }, { unique: true });

export const CoupleItem = model('CoupleItem', coupleItemSchema);
