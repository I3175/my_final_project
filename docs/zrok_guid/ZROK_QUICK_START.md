# 🚀 HƯỚNG DẪN NHANH ZROK

## ✅ Bạn đã có:
- Zrok URL: `https://ak5b9x8stz13.share.zrok.io`
- Zrok token: `LwPoLHv3trgE`

## 📝 CÁC BƯỚC TIẾP THEO:

### 1. Cấu hình `.env` file

Thêm các dòng sau vào file `.env`:

```env
# Bật zrok (server sẽ tự động tạo tunnel mới khi start)
# Nếu bạn đã chạy zrok thủ công, có thể set = false để dùng URL hiện tại
ZROK_ENABLED=true

# Hoặc nếu muốn dùng URL hiện tại mà không để server tự động tạo tunnel mới:
# ZROK_ENABLED=false
# APP_URL=https://ak5b9x8stz13.share.zrok.io
# BACKEND_URL=https://ak5b9x8stz13.share.zrok.io

# Fallback URLs (nếu zrok không hoạt động)
APP_URL=http://localhost:3000
BACKEND_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3000

# VietQR Webhook (để trống để tự động sử dụng zrok URL)
VIETQR_WEBHOOK_URL=

# Google OAuth (để trống để tự động sử dụng zrok URL)
GOOGLE_REDIRECT_URI=
```

### 2. Khởi động Server

```bash
npm run dev
```

**Lưu ý:** 
- Nếu `ZROK_ENABLED=true`, server sẽ tự động tạo một zrok tunnel mới (URL có thể khác với URL hiện tại)
- Nếu bạn muốn dùng URL `https://ak5b9x8stz13.share.zrok.io` hiện tại, bạn có 2 lựa chọn:

#### Lựa chọn A: Để zrok chạy thủ công (khuyến nghị)
1. Giữ terminal hiện tại đang chạy `zrok share public http://localhost:3000`
2. Set `ZROK_ENABLED=false` trong `.env`
3. Set `APP_URL=https://ak5b9x8stz13.share.zrok.io` trong `.env`
4. Khởi động server: `npm run dev`

#### Lựa chọn B: Để server tự động quản lý zrok
1. Set `ZROK_ENABLED=true` trong `.env`
2. Khởi động server: `npm run dev`
3. Server sẽ tự động tạo tunnel mới và hiển thị URL trong console
4. Sử dụng URL mới từ console output

### 3. Cấu hình Webhook VietQR/payOS

Sử dụng URL sau để cấu hình webhook:

```
POST https://ak5b9x8stz13.share.zrok.io/api/payments/vietqr/webhook
```

**Headers:**
```
Content-Type: application/json
X-VietQR-Signature: <HMAC_SHA256_signature>
```

**Body mẫu:**
```json
{
  "orderCode": "TMNAP123456",
  "amount": 200000,
  "transactionId": "MB-20241121001",
  "bankCode": "mbbank",
  "description": "NAP-TMNAP123456 thanh toan vi"
}
```

### 4. Cấu hình Google OAuth

1. Truy cập [Google Cloud Console](https://console.cloud.google.com/)
2. Vào **APIs & Services** > **Credentials**
3. Chỉnh sửa OAuth 2.0 Client ID của bạn
4. Thêm **Authorized redirect URIs**:
   ```
   https://ak5b9x8stz13.share.zrok.io/api/auth/google/callback
   ```

### 5. Test kết nối

Kiểm tra server đang chạy:
```bash
# Test local
curl http://localhost:3000/health

# Test qua zrok
curl https://ak5b9x8stz13.share.zrok.io/health
```

Nếu cả hai đều trả về `{"status":"OK"}`, bạn đã setup thành công! 🎉

---

## 🔄 Nếu URL thay đổi

Nếu bạn khởi động lại zrok tunnel, URL có thể thay đổi. Khi đó:

1. **Cập nhật webhook URL** trong VietQR/payOS dashboard
2. **Cập nhật Google OAuth redirect URI** trong Google Cloud Console
3. Hoặc sử dụng **reserved share** để có URL cố định (cần zrok account có quyền)

---

## 📚 Tài liệu tham khảo

- [ZROK_SETUP.md](./ZROK_SETUP.md) - Hướng dẫn chi tiết
- [SETUP.md](./SETUP.md) - Setup tổng quan

