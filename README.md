# LaViLove 💕

App cặp đôi của Lâm (Đực) và Vi (Na). Tên ghép từ Lâm + Vi, đọc như "la vie" (cuộc sống).

App dành cho hai người yêu nhau: câu hỏi mỗi ngày, thử thách cặp đôi, kho kỷ niệm, trò chơi và khu vườn tình yêu.

- Kế hoạch chi tiết: [docs/plan.md](docs/plan.md)
- Bản thiết kế giao diện: [Love – Giao diện app cặp đôi](https://claude.ai/artifact/WSr8EQdEpPEnN2M8sfWdEc)

## Cấu trúc

| Thư mục | Là gì |
|---|---|
| `mobile/` | App điện thoại (React Native + Expo) |
| `server/` | Máy chủ (Node.js + Express + MongoDB) |
| `docs/` | Tài liệu, kế hoạch |

## Chạy thử

1. Máy chủ: sao chép `server/.env.example` thành `server/.env.local`, điền khoá, rồi:
   ```powershell
   cd server; npm install; npm run dev
   ```
   Kiểm tra các dịch vụ: `npm run check:services`
2. App: cài Expo Go trên điện thoại, rồi:
   ```powershell
   cd mobile; npm install; npx expo start
   ```
   Quét mã QR bằng điện thoại (cùng Wi‑Fi với máy tính).
