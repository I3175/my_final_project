# 1. Install dependencies (cần thêm swagger packages)
npm install swagger-jsdoc swagger-ui-express

# 2. Setup database
npm run setup

# 3. Seed sample data
npm run seed

# 4. Start server
npm run dev

# Production mode
npm start


# 5. Email/SMTP configuration
Add the following variables to your `.env` file so password reset emails can be sent:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=yootima7@gmail.com
SMTP_PASS=xwpb fwha bswe ust
EMAIL_FROM="TaskMaster <no-reply@taskmaster.com>"
# Optional overrides
# RESET_OTP_EXPIRY_MINUTES=10
# RESET_TOKEN_EXPIRY_MINUTES=30
# RESET_MAX_ATTEMPTS=5
```

> Use an app password (not your normal Gmail password) or any SMTP provider you trust. When these values are missing, the API will reject forgot-password requests.

# 6. Zrok Tunnel (Optional - để expose local server ra internet)

Để webhook và Google OAuth hoạt động với local server, bạn có thể sử dụng Zrok để tạo public URL.

**Cài đặt Zrok:**
```bash
# Windows: winget install openziti.zrok
# macOS: brew install zrok
# Linux: Download từ https://github.com/openziti/zrok/releases
```

**Cấu hình:**
```env
ZROK_ENABLED=true  # Bật zrok tunnel tự động khi server start
```

Khi server khởi động, zrok sẽ tự động tạo public URL và cập nhật `APP_URL` và `BACKEND_URL`. Xem chi tiết tại [ZROK_SETUP.md](./ZROK_SETUP.md).

# 7. VNPay payment integration

Cấu hình VNPay để thanh toán qua QR code và nạp tiền vào ví.

```
APP_URL=http://localhost:3000                  # Base URL để build return URL và IPN (tự động cập nhật nếu dùng zrok)
VNPAY_TMN_CODE=WSPZNXRN                        # Terminal ID từ VNPay
VNPAY_HASH_SECRET=954VZHSV8A6XBXSPT6TYSJ3D9CJAKNON  # Secret Key từ VNPay
VNPAY_PAYMENT_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html  # Test URL (thay bằng production URL khi deploy)
VNPAY_ORDER_PREFIX=TMNAP                        # Prefix cho order code
VNPAY_EXPIRE_MINUTES=15                         # Thời gian hết hạn (phút)
VNPAY_RETURN_URL=                               # Để trống để tự động sử dụng APP_URL/api/payments/vnpay/return
VNPAY_IPN_URL=                                  # Để trống để tự động sử dụng APP_URL/api/payments/vnpay/ipn
```

**Payment endpoints:**
- Return URL: `GET /api/payments/vnpay/return` - VNPay redirect về sau khi thanh toán
- IPN URL: `POST /api/payments/vnpay/ipn` - VNPay gửi thông báo thanh toán (Instant Payment Notification)

**Cấu hình trong VNPay Dashboard:**
1. Đăng nhập vào VNPay Merchant Portal
2. Vào phần **Cấu hình** > **Thông tin kết nối**
3. Cấu hình:
   - **Return URL**: `https://your-domain.com/api/payments/vnpay/return`
   - **IPN URL**: `https://your-domain.com/api/payments/vnpay/ipn`
4. Lưu cấu hình

**Lưu ý:** 
- Nếu sử dụng zrok, return URL và IPN URL sẽ tự động là `https://your-zrok-url.zrok.io/api/payments/vnpay/return` và `/ipn`
- Server sẽ tự động xác nhận thanh toán khi nhận IPN từ VNPay
- Bảng `wallet_deposits` đã được tạo tự động khi chạy `npm run setup`
- Đảm bảo IPN URL có thể truy cập được từ internet (dùng zrok hoặc deploy lên server)

