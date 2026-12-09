/**
 * Đọc cấu hình từ file .env.local và kiểm tra cho đúng.
 * Mọi nơi khác trong code lấy cấu hình từ đây, không đọc process.env trực tiếp.
 */
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv({ path: '.env.local', quiet: true });
loadDotenv({ quiet: true }); // .env (nếu có) dùng làm dự phòng, ví dụ trên Render

// Biến bỏ trống ("") được coi như chưa điền
const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined));

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  APP_TIMEZONE: z.string().default('Asia/Ho_Chi_Minh'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET phải dài ít nhất 32 ký tự'),
  JWT_EXPIRES_IN: z.string().default('30d'),

  MONGODB_URI: optional,
  MONGODB_DB_NAME: z.string().default('love'),

  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
  CLOUDINARY_FOLDER: z.string().default('love'),

  EXPO_ACCESS_TOKEN: optional,

  OPENROUTER_API_KEY: optional,
  // Một hoặc nhiều model, cách nhau bởi dấu phẩy. Model đầu bận thì OpenRouter tự chuyển sang model sau.
  OPENROUTER_MODEL: z
    .string()
    .default('nvidia/nemotron-3-ultra-550b-a55b:free,nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free')
    .transform((v) => v.split(',').map((m) => m.trim()).filter(Boolean))
    .pipe(z.array(z.string()).min(1, 'Cần ít nhất 1 model')),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_APP_NAME: z.string().default('LaViLove'),
  AI_DAILY_LIMIT_PER_COUPLE: z.coerce.number().int().positive().default(20),

  // Gửi email quên mật khẩu qua Resend (resend.com, gói miễn phí 3.000 email/tháng)
  RESEND_API_KEY: optional,
  EMAIL_FROM: z.string().default('LaViLove <onboarding@resend.dev>'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ File .env.local chưa đúng:');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;

/** Dịch vụ nào đã được điền đủ khoá để dùng */
export const configured = {
  database: Boolean(env.MONGODB_URI),
  cloudinary: Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
  expoPush: true, // Expo Push chạy được cả khi không có token
  ai: Boolean(env.OPENROUTER_API_KEY),
  email: Boolean(env.RESEND_API_KEY),
};
