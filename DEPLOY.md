# Hướng dẫn Deploy Public Internet — Sip & Spill (Deployment Guide)

Tài liệu này hướng dẫn cách đưa **Sip & Spill** lên Internet công cộng qua **HTTPS** để bạn bè chỉ cần quét mã QR hoặc mở link trên bất kỳ điện thoại nào (4G/5G hoặc Wi-Fi) là vào bàn chơi ngay.

---

## Cách 1: Vercel + Upstash Redis (Khuyến nghị nếu bạn dùng Vercel)

Dự án đã có sẵn **`vercel.json`**, **`api/index.ts`** và chế độ **Serverless HTTP Sync + Upstash Redis** (`server/persistence.ts`) để chạy trực tiếp trên Vercel mà không bị lỗi mất WebSocket hay mất RAM giữa các serverless function.

### Các bước thực hiện:
1. Đẩy mã nguồn lên **GitHub** (hoặc GitLab/Bitbucket).
2. Vào [Vercel Dashboard](https://vercel.com) -> **Add New... -> Project** -> chọn repo **Sip & Spill**.
3. Vercel tự đọc **`vercel.json`**:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist/client`
4. **Gắn Upstash Redis (Bắt buộc trên Vercel để ~10 máy dùng chung dữ liệu ổn định):**
   - Trong project trên Vercel, mở tab **Storage** (hoặc **Marketplace**) -> chọn **Upstash -> Upstash for Redis** -> gói **Free** -> bấm **Connect** vào project.
   - Vercel tự động thêm cặp biến `KV_REST_API_URL` & `KV_REST_API_TOKEN` (hoặc bạn tự dán `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` vào **Settings -> Environment Variables**).
5. Bấm **Deploy** (hoặc **Redeploy** sau khi gắn Redis).
6. Kiểm tra sau khi deploy:
   - Mở `https://<domain-cua-ban>.vercel.app/health` -> kết quả phải thấy `"ok":true,"mode":"serverless-http","storage":"upstash-redis"`.

---

## Cách 2: Render (Single-Origin WebSocket `wss://` — Có `render.yaml`)

Repository đã có sẵn file **`render.yaml`**. Nếu dùng Render, app chạy **WebSocket gốc (`/ws`)** với độ trễ <50ms.

1. Đẩy mã nguồn lên GitHub.
2. Đăng nhập [Render Dashboard](https://dashboard.render.com) -> **New + -> Blueprint** -> chọn repo.
3. Render tự đọc `render.yaml` (`npm install && npm run build`, `npm start`, health check `/health`).
4. *(Khuyên dùng)* Gắn thêm 2 biến môi trường `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (miễn phí từ [console.upstash.com](https://console.upstash.com)) để nếu server Render ngủ/restart thì 10 điện thoại vẫn giữ nguyên phòng đang chơi.

---

## Cách 3: Railway

1. Đăng nhập [Railway](https://railway.app) -> **New Project -> Deploy from GitHub repo**.
2. Cấu hình:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Healthcheck Path:** `/health`
3. Trong **Settings -> Networking**, chọn **Generate Domain**.
4. Đặt `NODE_ENV=production` (và tùy chọn `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`).

---

## Cách 4: Fly.io hoặc Docker VPS

### Docker
```bash
docker build -t sip-and-spill:latest .
docker run -d \
  --name sip-and-spill \
  --restart unless-stopped \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e PORT=3000 \
  sip-and-spill:latest
```
*(Mặc định Docker lưu snapshot phòng xuống `data/rooms.json`, hoặc bạn truyền thêm `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`.)*

### Reverse Proxy (Caddy / Nginx)
- **Caddy:** tự động cấp SSL + hỗ trợ `wss://`:
  ```caddyfile
  sipandspill.yourdomain.com {
      reverse_proxy 127.0.0.1:3000
  }
  ```
- **Nginx:** bật `proxy_http_version 1.1`, `Upgrade $http_upgrade`, `Connection "upgrade"` cho `/ws`.

---

## Cách bạn bè vào bàn trên điện thoại

1. **Chủ bàn:** Mở link web đã deploy -> nhập tên & chọn biểu tượng -> bấm **Tạo Bàn Tiệc**.
2. **Mời cả nhóm (~10 người):** Bấm **Mời Bạn** để hiện **Mã QR** hoặc **Sao Chép Link Mời** (`/room/CODE`) gửi vào nhóm chat.
3. **Tham gia & Tự khôi phục:** Bạn bè quét QR hoặc bấm link, nhập tên là vào bàn ngay. Nếu lỡ khóa màn hình hay chuyển ứng dụng rồi quay lại, app tự kết nối lại đúng lượt và giữ nguyên dữ liệu.
