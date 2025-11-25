# 💳 HƯỚNG DẪN CẤU HÌNH VNPAY

## 📋 TỔNG QUAN

VNPay cho phép thanh toán qua QR code và các phương thức thanh toán khác. Hệ thống sẽ tự động:
- Tạo payment URL để user thanh toán
- Nhận thông báo thanh toán qua IPN (Instant Payment Notification)
- Cập nhật trạng thái payment
- Cộng tiền vào ví của worker

---

## ⚙️ CẤU HÌNH

### 1. Cấu hình `.env` file

Thêm các biến sau vào file `.env`:

```env
# Thông tin VNPay
VNPAY_TMN_CODE=WSPZNXRN
VNPAY_HASH_SECRET=954VZHSV8A6XBXSPT6TYSJ3D9CJAKNON
VNPAY_PAYMENT_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html

# Cấu hình đơn hàng
VNPAY_ORDER_PREFIX=TMNAP
VNPAY_EXPIRE_MINUTES=15

# URLs (để trống để tự động sử dụng APP_URL/zrok URL)
VNPAY_RETURN_URL=
VNPAY_IPN_URL=

# Base URL (đã cấu hình với zrok)
APP_URL=https://ak5b9x8stz13.share.zrok.io
BACKEND_URL=https://ak5b9x8stz13.share.zrok.io
```

**Lưu ý quan trọng:**
- `VNPAY_TMN_CODE`: Terminal ID từ VNPay (ví dụ: WSPZNXRN)
- `VNPAY_HASH_SECRET`: Secret Key từ VNPay (dùng để tạo và verify checksum)
- `VNPAY_PAYMENT_URL`: URL thanh toán (sandbox hoặc production)
- `VNPAY_RETURN_URL`: Để trống, server sẽ tự động sử dụng `APP_URL + /api/payments/vnpay/return`
- `VNPAY_IPN_URL`: Để trống, server sẽ tự động sử dụng `APP_URL + /api/payments/vnpay/ipn`

### 2. URLs

Return URL và IPN URL của bạn sẽ là:
```
Return URL: https://ak5b9x8stz13.share.zrok.io/api/payments/vnpay/return
IPN URL: https://ak5b9x8stz13.share.zrok.io/api/payments/vnpay/ipn
```

---

## 🔧 CẤU HÌNH TRONG VNPAY MERCHANT PORTAL

### Bước 1: Đăng nhập VNPay Merchant Portal

1. Truy cập: https://sandbox.vnpayment.vn/ (test) hoặc https://merchant.vnpayment.vn/ (production)
2. Đăng nhập với tài khoản merchant của bạn

### Bước 2: Cấu hình Return URL và IPN URL

1. Vào phần **Cấu hình** > **Thông tin kết nối**
2. Thêm các URL sau:

**Return URL:**
```
https://ak5b9x8stz13.share.zrok.io/api/payments/vnpay/return
```

**IPN URL (Instant Payment Notification):**
```
https://ak5b9x8stz13.share.zrok.io/api/payments/vnpay/ipn
```

3. Lưu cấu hình

**Lưu ý:**
- Return URL: Nơi VNPay redirect user về sau khi thanh toán
- IPN URL: Nơi VNPay gửi thông báo thanh toán (webhook)
- Cả 2 URL phải có thể truy cập được từ internet (dùng zrok hoặc deploy lên server)

---

## 🔄 QUY TRÌNH THANH TOÁN

### 1. User tạo thanh toán

User nhấn nút "Thanh toán" trong app, hệ thống sẽ:
- Tạo order code duy nhất
- Tạo payment URL với checksum
- Hiển thị nút "Thanh toán qua VNPay"

### 2. User thanh toán

User nhấn nút, được redirect đến VNPay:
- Chọn phương thức thanh toán (QR, thẻ, ví điện tử...)
- Hoàn tất thanh toán

### 3. VNPay xử lý

Sau khi thanh toán:
- **Return URL**: VNPay redirect user về `https://your-domain.com/api/payments/vnpay/return`
- **IPN URL**: VNPay gửi POST request đến `https://your-domain.com/api/payments/vnpay/ipn`

### 4. Server xử lý

Server sẽ:
- Verify checksum từ VNPay
- Kiểm tra số tiền và order code
- Cập nhật trạng thái payment
- Cộng tiền vào ví (nếu là nạp tiền)
- Cập nhật task status (nếu là thanh toán task)

---

## 🧪 KIỂM TRA VÀ DEBUG

### 1. Kiểm tra cấu hình

```bash
# Kiểm tra biến môi trường
echo $VNPAY_TMN_CODE
echo $VNPAY_HASH_SECRET
```

### 2. Test payment flow

1. **Tạo payment:**
   ```bash
   curl -X POST http://localhost:3000/api/client/tasks/1/payment \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"amount": 100000}'
   ```

2. **Kiểm tra payment URL:**
   - Response sẽ có `paymentUrl`
   - Mở URL trong browser để test

3. **Test với VNPay sandbox:**
   - Sử dụng thẻ test từ VNPay
   - Thanh toán thành công
   - Kiểm tra return URL và IPN

### 3. Kiểm tra logs

Xem logs server để debug:
```bash
# Logs khi nhận return URL
VNPay Return received

# Logs khi nhận IPN
VNPay IPN received
```

### 4. Các lỗi thường gặp

**Lỗi: "Chữ ký VNPay không hợp lệ"**
- Kiểm tra `VNPAY_HASH_SECRET` có đúng không
- Đảm bảo secret key không có khoảng trắng

**Lỗi: "Không tìm thấy mã đơn hàng"**
- Kiểm tra order code có được tạo đúng không
- Kiểm tra database có record payment/deposit không

**Lỗi: "Số tiền thanh toán không khớp"**
- Kiểm tra amount trong payment URL
- Kiểm tra amount trong IPN response

**IPN không được gọi:**
- Đảm bảo IPN URL có thể truy cập được từ internet
- Kiểm tra firewall/security settings
- Kiểm tra cấu hình trong VNPay dashboard

---

## 📝 CHECKLIST

Trước khi deploy production:

- [ ] Đã cấu hình `VNPAY_TMN_CODE` trong `.env`
- [ ] Đã cấu hình `VNPAY_HASH_SECRET` trong `.env`
- [ ] Đã cấu hình `VNPAY_PAYMENT_URL` (production URL)
- [ ] Đã cấu hình Return URL trong VNPay dashboard
- [ ] Đã cấu hình IPN URL trong VNPay dashboard
- [ ] Đã test với VNPay sandbox
- [ ] Đã kiểm tra return URL hoạt động
- [ ] Đã kiểm tra IPN URL hoạt động
- [ ] Đã test với số tiền thực tế (nhỏ)
- [ ] Đã kiểm tra logs và error handling

---

## 🔒 BẢO MẬT

1. **Không commit secret key vào git:**
   - Thêm `.env` vào `.gitignore`
   - Không commit file chứa secret key

2. **Sử dụng HTTPS:**
   - Đảm bảo Return URL và IPN URL dùng HTTPS
   - VNPay yêu cầu HTTPS cho production

3. **Verify checksum:**
   - Luôn verify checksum từ VNPay
   - Không xử lý payment nếu checksum không hợp lệ

4. **Kiểm tra số tiền:**
   - Luôn so sánh số tiền trong IPN với số tiền trong database
   - Không xử lý nếu số tiền không khớp

---

## 📚 TÀI LIỆU THAM KHẢO

- [VNPay Documentation](https://sandbox.vnpayment.vn/apis/)
- [VNPay Integration Guide](https://sandbox.vnpayment.vn/apis/docs/huong-dan-tich-hop/)

---

## 🆘 HỖ TRỢ

Nếu gặp vấn đề:
1. Kiểm tra logs server
2. Kiểm tra cấu hình trong `.env`
3. Kiểm tra cấu hình trong VNPay dashboard
4. Liên hệ VNPay support: support@vnpayment.vn

