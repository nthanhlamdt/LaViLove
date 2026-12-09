import { Schema, model } from 'mongoose';

const commentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 500 },
  },
  { timestamps: true },
);

/** Ảnh và video (file thật nằm trên Cloudinary, ở đây chỉ lưu đường link) */
const mediaSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }, // chỉ người này được sửa/xoá
    kind: { type: String, enum: ['image', 'video'], required: true },
    url: { type: String, required: true },
    cloudinaryPublicId: { type: String, required: true },
    width: Number,
    height: Number,
    durationSec: { type: Number, max: 60 }, // video tối đa 60 giây
    caption: { type: String, maxlength: 300 },
    takenAt: Date,
    origin: { type: String, enum: ['album', 'challenge', 'memory', 'journal', 'avatar'], default: 'album' },
    bytes: Number, // dung lượng file (video tối đa 100 MB)
    // Nơi chụp, tự đọc từ GPS trong ảnh (EXIF) hoặc người dùng nhập. GeoJSON: [kinh độ, vĩ độ]
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
    },
    placeName: { type: String, maxlength: 120 },
    // Có hiện trong album chung không: ảnh thử thách chỉ vào album khi đã được duyệt
    inAlbum: { type: Boolean, default: true },
    likedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    comments: { type: [commentSchema], default: [] },
  },
  { timestamps: true },
);
mediaSchema.index({ coupleId: 1, createdAt: -1 });
mediaSchema.index({ coupleId: 1, takenAt: -1 });
mediaSchema.index({ location: '2dsphere' }, { sparse: true });

export const Media = model('Media', mediaSchema);

/** Khoảnh khắc: dùng cho dòng thời gian và bản đồ */
const memorySchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 80 },
    description: { type: String, maxlength: 2000 },
    date: { type: Date, required: true },
    mediaIds: [{ type: Schema.Types.ObjectId, ref: 'Media' }],
    place: {
      name: String,
      // GeoJSON: [kinh độ, vĩ độ]
      location: {
        type: { type: String, enum: ['Point'] },
        coordinates: { type: [Number], default: undefined },
      },
    },
  },
  { timestamps: true },
);
memorySchema.index({ coupleId: 1, date: -1 });
memorySchema.index({ 'place.location': '2dsphere' }, { sparse: true });

export const Memory = model('Memory', memorySchema);

/** Nhật ký tình yêu */
const journalEntrySchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, required: true, maxlength: 20000 },
    mediaIds: [{ type: Schema.Types.ObjectId, ref: 'Media' }],
  },
  { timestamps: true },
);

export const JournalEntry = model('JournalEntry', journalEntrySchema);
