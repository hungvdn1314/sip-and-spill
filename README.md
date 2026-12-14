# Sip & Spill — Mobile-First Real-Time Party & Deep-Talk Web App

**Sip & Spill** là ứng dụng web trò chơi bàn tiệc & tâm sự nhóm bạn (~10 người) theo thời gian thực trên trình duyệt điện thoại, thay thế hoàn toàn bộ bài giấy — **không đồng hồ đếm ngược (zero countdown timers)**, chơi trọn nhịp cuộc vui.

**Sip & Spill** works seamlessly both as a single-origin Node/WebSocket server (`npm start`) and on **Vercel Serverless + Upstash Redis** via automatic dual-transport (`ws` locally/Docker/Render, adaptive HTTP sync on Vercel).

---

## Tính năng nổi bật / Key Features

- **Vào phòng tức thì / Frictionless Room Join:**
  - Chủ bàn tạo phòng trong 1 chạm và chia sẻ **Mã phòng 5 ký tự**, **Link mời** (`/?room=CODE` hoặc `/room/CODE`), hoặc **Mã QR**.
  - Bạn bè mở trình duyệt trên điện thoại, nhập tên + chọn biểu tượng là vào bàn ngay, không cần tài khoản.
  - Tự động khôi phục phiên chơi (`localStorage` + `room:rejoin`) khi lỡ F5 hoặc khóa màn hình.
- **Không đồng hồ đếm ngược / Zero Countdown Timers:**
  - Mọi lượt rút bài, bỏ phiếu và chuyển vòng đều diễn ra theo nhịp bấm tự nhiên của bàn tiệc.
- **6 trò chơi hoàn chỉnh / 6 Complete Playable Games:**
  1. **Bài Hoàng Đế (`kings_cup`)**: Bộ bài 52 lá xáo trên server, rút trọn 52 lá mới xáo lại, lá 5 *Bàn Tay Nhanh* có nhịp 3-2-1 đồng bộ, lá 9 *Nối Chữ*, lá 10/J tự format luật ghim + gợi ý 1 chạm, lá 8 *Đồng Minh*, lá K thứ 4 phạt Ly Vua +3 ngụm.
  2. **Gián Điệp Bàn Nhậu (`undercover_spy`)**: 36 cặp từ khóa tiếng Việt, bảo mật tách riêng từng điện thoại trên server (máy Dân Thường không nhận từ khóa phe kia), nút che/hiện từ chống nhìn trộm, bỏ phiếu kín & lộ phe.
  3. **Thật Hay Thách (`truth_or_dare`)**: 48 câu hỏi/thử thách 2 cấp độ (*Khởi Động* / *Tới Bến*), đổi câu hoặc đặt kèo riêng có tự động format.
  4. **Ai Là Người...? (`most_likely`)**: 32 câu hỏi + tự đặt câu hỏi, bỏ phiếu kín đồng thời và lật kết quả cùng lúc.
  5. **Tôi Chưa Từng... (`never_have_i_ever`)**: 32 câu khai thật + tự đặt câu hỏi, đổi lựa chọn không bị cộng trùng ngụm.
  6. **Tâm Sự Đêm Khuya (`deep_talk`)**: 105 câu hỏi chia sẻ sâu theo 5 chủ đề (*Năm Qua*, *Hội Bạn*, *Tình Yêu*, *Bản Thân*, *Năm Mới*) với giao diện lật bài tối giản.
- **Kết nối bàn tiệc liên tục / Live Party Social Layer:**
  - Nút hô **`1-2-3 Zô!`** toàn bàn, **Nhắn Bàn (Party Feed)**, **Trạng thái**, **Bộ đếm ngụm**, **Danh hiệu bàn tiệc** và **Điều khiển chủ bàn** (chuyển lượt, đổi game, trao quyền, mời rời bàn).

---

## Lưu trữ & Kiến trúc / Data Persistence & Architecture

- **RAM + Write-Through Persistence (`server/persistence.ts`):**
  - Đang chơi: xử lý trực tiếp trên `RoomStore` cho độ trễ tối thiểu.
  - Lưu bền vững (TTL 24h): tự động dùng **Upstash Redis REST** khi có `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (hoặc `KV_REST_API_URL` / `KV_REST_API_TOKEN` từ Vercel Marketplace), và fallback về file nguyên tử `data/rooms.json` khi chạy local/Docker/VPS.
- **Dual-Transport (`client/src/lib/wsClient.ts`):**
  - Tự kiểm tra `GET /api/config`: dùng **WebSocket (`/ws`)** trên Node/Docker/Render/Fly.io và **Serverless HTTP Sync (`/api/rooms/:code/*`)** trên Vercel.

---

## Chạy máy local, Build & Kiểm thử / Local Dev, Build & Testing

Yêu cầu / Prerequisites: **Node.js >= 22** và **npm**.

```bash
# Cài dependencies
npm install

# Chạy dev mode (Express + WS :3000 & Vite :5173)
npm run dev

# Build production -> dist/server/, dist/api/, dist/shared/, dist/client/
npm run build

# Chạy production server (mặc định PORT=3000)
npm start

# Chạy unit + integration tests (10-client WS & Serverless HTTP)
npm test

# Chạy Playwright E2E (375x812, 430x932 & 2-browser real-time flow)
npm run test:e2e
```

---

## Deploy lên Vercel & Public Hosting

Xem hướng dẫn chi tiết cho **Vercel + Upstash Redis**, **Render**, **Railway**, **Fly.io** và **Docker/VPS** tại **[DEPLOY.md](./DEPLOY.md)**.
