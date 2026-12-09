/**
 * Cloudinary: kho chứa ảnh/video.
 * Cách làm an toàn: app xin máy chủ một "chữ ký" rồi tự tải ảnh thẳng lên Cloudinary.
 * Khoá bí mật (API secret) chỉ nằm trên máy chủ.
 */
import { v2 as cloudinary } from 'cloudinary';
import { env, configured } from '../config/env.js';

if (configured.cloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function ensureConfigured() {
  if (!configured.cloudinary) throw new Error('Chưa điền CLOUDINARY_* trong .env.local');
}

/** Tạo chữ ký để app tải 1 file lên một thư mục con, ví dụ "users/<id>" hoặc "couples/<id>" */
export function createUploadSignature(subfolder: string, kind: 'image' | 'video') {
  ensureConfigured();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = `${env.CLOUDINARY_FOLDER}/${subfolder}`;
  const paramsToSign = { timestamp, folder };
  const signature = cloudinary.utils.api_sign_request(paramsToSign, env.CLOUDINARY_API_SECRET!);
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${kind}/upload`,
    apiKey: env.CLOUDINARY_API_KEY!,
    timestamp,
    folder,
    signature,
  };
}

/** Xoá file khỏi Cloudinary (khi người đăng xoá ảnh, hoặc khi xoá dữ liệu cặp đôi) */
export async function deleteAsset(publicId: string, kind: 'image' | 'video' = 'image') {
  ensureConfigured();
  return cloudinary.uploader.destroy(publicId, { resource_type: kind });
}

/** Link ảnh thu nhỏ để hiển thị lưới album cho nhẹ */
export function thumbnailUrl(publicId: string, size = 400) {
  return cloudinary.url(publicId, { width: size, height: size, crop: 'fill', quality: 'auto', fetch_format: 'auto' });
}

/** Thông tin thật của file đã tải lên: kích thước, dung lượng, độ dài video */
export async function describeAsset(publicId: string, kind: 'image' | 'video') {
  ensureConfigured();
  const r = (await cloudinary.api.resource(publicId, { resource_type: kind })) as {
    width?: number; height?: number; bytes?: number; duration?: number;
  };
  return { width: r.width, height: r.height, bytes: r.bytes, duration: r.duration };
}

/** Gọi thử Cloudinary để biết khoá có đúng không */
export async function pingCloudinary() {
  ensureConfigured();
  return cloudinary.api.ping();
}
