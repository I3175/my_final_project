# 🚀 HƯỚNG DẪN TÍCH HỢP ZROK

## 📋 TỔNG QUAN

Zrok là công cụ tạo public tunnel để expose local server ra internet, giúp:
- Webhook từ VietQR/payOS có thể gọi đến server local
- Google OAuth callback có thể hoạt động với local server
- Test và develop với các dịch vụ bên ngoài dễ dàng hơn

---

## ⚙️ CÀI ĐẶT

### 1. Cài đặt Zrok

**Windows:**
```powershell
# Download từ https://github.com/openziti/zrok/releases
# Hoặc sử dụng winget
winget install openziti.zrok
```

**macOS:**
```bash
brew install zrok
```

**Linux:**
```bash
# Download từ https://github.com/openziti/zrok/releases
# Hoặc sử dụng package manager tương ứng
```

### 2. Đăng ký và xác thực Zrok

```bash
# Đăng ký tài khoản (nếu chưa có)
zrok enable

# Hoặc đăng nhập với token
zrok enable --token YOUR_TOKEN
```

### 3. Cấu hình Environment Variables

Thêm vào file `.env`:

```env
# Enable Zrok tunnel (set to 'true' để bật)
ZROK_ENABLED=true

# Các biến khác (sẽ được tự động cập nhật khi zrok tunnel khởi động)
APP_URL=http://localhost:3000          # Fallback nếu zrok không hoạt động
BACKEND_URL=http://localhost:3000      # Fallback nếu zrok không hoạt động
FRONTEND_URL=http://localhost:3000     # Frontend URL (không thay đổi)

# VietQR Webhook (sẽ tự động sử dụng zrok URL nếu có)
VIETQR_WEBHOOK_URL=                    # Để trống để tự động sử dụng zrok URL

# Google OAuth (sẽ tự động sử dụng zrok URL nếu có)
GOOGLE_REDIRECT_URI=                   # Để trống để tự động sử dụng zrok URL
```

---

## 🚀 SỬ DỤNG

### 1. Khởi động Server với Zrok

```bash
# Set ZROK_ENABLED=true trong .env
npm run dev
```

Server sẽ tự động:
1. Kiểm tra zrok đã được cài đặt và xác thực
2. Khởi động zrok tunnel với public URL
3. Cập nhật `APP_URL` và `BACKEND_URL` để sử dụng zrok public URL
4. Hiển thị thông tin tunnel trong console

**Output mẫu:**
```
╔═══════════════════════════════════════════════════
║   TaskMaster API Server Running       
║   Port: 3000                           
║   Environment: development              
║   Socket.IO: Enabled ✓                 
╚═══════════════════════════════════════════════════

Starting zrok tunnel: zrok share public http://localhost:3000
[zrok] Sharing public http://localhost:3000...
[zrok] Public URL: https://abc123.zrok.io
✓ Zrok tunnel established: https://abc123.zrok.io

╔═══════════════════════════════════════════════════
║   Zrok Tunnel Active
║   Public URL: https://abc123.zrok.io
║   Webhook URL: https://abc123.zrok.io/api/payments/vietqr/webhook
║   Google OAuth Callback: https://abc123.zrok.io/api/auth/google/callback
╚═══════════════════════════════════════════════════
```

### 2. Cấu hình Webhook với VietQR/payOS

Khi zrok tunnel đã khởi động, bạn sẽ thấy public URL trong console. Sử dụng URL này để cấu hình webhook:

**Webhook URL:** `https://your-zrok-url.zrok.io/api/payments/vietqr/webhook`

**Headers cần thiết:**
- `X-VietQR-Signature`: HMAC SHA256 signature (nếu có `VIETQR_WEBHOOK_SECRET`)
- `Content-Type`: `application/json`

**Payload mẫu:**
```json
{
  "orderCode": "TMNAP123456",
  "amount": 200000,
  "transactionId": "MB-20241121001",
  "bankCode": "mbbank",
  "description": "NAP-TMNAP123456 thanh toan vi"
}
```

### 3. Cấu hình Google OAuth

1. Truy cập [Google Cloud Console](https://console.cloud.google.com/)
2. Vào **APIs & Services** > **Credentials**
3. Chỉnh sửa OAuth 2.0 Client ID
4. Thêm **Authorized redirect URIs**:
   - `https://your-zrok-url.zrok.io/api/auth/google/callback`

**Lưu ý:** URL sẽ thay đổi mỗi lần khởi động zrok tunnel (trừ khi sử dụng reserved share). Bạn có thể:
- Sử dụng reserved share để có URL cố định (cần zrok account có quyền)
- Hoặc cập nhật Google OAuth redirect URI mỗi lần khởi động server

---

## 🔧 TROUBLESHOOTING

### Zrok không khởi động được

**Lỗi: "Zrok is not installed"**
```bash
# Kiểm tra zrok đã được cài đặt
zrok --version

# Nếu chưa có, cài đặt theo hướng dẫn ở trên
```

**Lỗi: "Zrok is not authenticated"**
```bash
# Xác thực zrok
zrok enable

# Hoặc với token
zrok enable --token YOUR_TOKEN
```

**Lỗi: "Failed to get public URL from zrok"**
- Kiểm tra kết nối internet
- Kiểm tra zrok service đang chạy
- Thử khởi động zrok thủ công: `zrok share public http://localhost:3000`

### Webhook không nhận được request

1. **Kiểm tra zrok tunnel đang chạy:**
   - Xem console output để xác nhận public URL
   - Thử truy cập `https://your-zrok-url.zrok.io/health` trong browser

2. **Kiểm tra webhook URL:**
   - Đảm bảo dịch vụ thanh toán đang gửi đến đúng URL
   - Kiểm tra logs trong console để xem có request đến không

3. **Kiểm tra signature:**
   - Đảm bảo `VIETQR_WEBHOOK_SECRET` được cấu hình đúng
   - Kiểm tra header `X-VietQR-Signature` trong request

### Google OAuth không hoạt động

1. **Kiểm tra redirect URI:**
   - Đảm bảo redirect URI trong Google Cloud Console khớp với zrok URL
   - URL phải chính xác, bao gồm cả `https://` và path `/api/auth/google/callback`

2. **Kiểm tra zrok URL:**
   - Xem console output để lấy zrok public URL
   - Cập nhật Google OAuth redirect URI nếu cần

---

## 📝 LƯU Ý

1. **URL thay đổi:** Mỗi lần khởi động zrok tunnel, public URL có thể thay đổi (trừ khi dùng reserved share)
2. **Bảo mật:** Zrok public URL có thể truy cập được từ internet, đảm bảo:
   - Sử dụng HTTPS (zrok tự động cung cấp)
   - Cấu hình webhook secret để xác thực request
   - Không expose thông tin nhạy cảm trong logs
3. **Performance:** Zrok tunnel có thể có độ trễ nhỏ so với local server
4. **Rate limiting:** Một số dịch vụ có thể giới hạn số lượng request đến public URL

---

## 🔗 TÀI LIỆU THAM KHẢO

- [Zrok Documentation](https://zrok.io/)
- [Zrok GitHub](https://github.com/openziti/zrok)
- [Google OAuth Setup](./HUONG_DAN_GOOGLE_OAUTH.md)
- [VietQR Setup](./SETUP.md)

