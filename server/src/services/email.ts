/** Gửi email (mã đặt lại mật khẩu) qua Resend. Chưa có khoá thì in ra cửa sổ máy chủ. */
import { env, configured } from '../config/env.js';

export async function sendEmail(to: string, subject: string, text: string) {
  if (!configured.email) {
    console.log(`✉️  (Chưa cấu hình RESEND_API_KEY) Email tới ${to}: ${subject}\n${text}`);
    return { sent: false };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Resend báo lỗi ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { sent: true };
}
