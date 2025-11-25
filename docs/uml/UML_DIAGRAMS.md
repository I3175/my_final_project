# BIỂU ĐỒ UML - HỆ THỐNG TASKMASTER

## 1. BIỂU ĐỒ USE CASE (Use Case Diagram)

Để chi tiết hơn, phần Use Case được tách thành **03 biểu đồ riêng** cho từng tác nhân chính: Client, Worker và Admin. Mỗi biểu đồ kế thừa đầy đủ danh sách use case liên quan và thể hiện rõ kết nối với các hệ thống/phụ tác nhân như Payment Gateway hoặc đối tác đối thoại (Client ↔ Worker).

### 1.1. Client Use Case Diagram

#### Biểu đồ PlantUML
```plantuml
!include ./uml/use_case_client.puml
```

#### Nhóm chức năng
- **Quản lý Task**: tạo, xem, cập nhật, xóa task và xem thống kê hiệu suất.
- **Ứng tuyển & Hợp tác**: xem applications, chấp nhận/từ chối, chat với worker, gửi review.
- **Tài chính & Thanh toán**: thanh toán task, xác nhận offline, xem lịch sử (có tương tác VNPay).
- **People & Profile**: đăng ký/đăng nhập, quản lý profile, tìm kiếm & xem profile worker, nhận thông báo.

### 1.2. Worker Use Case Diagram

#### Biểu đồ PlantUML
```plantuml
!include ./uml/use_case_worker.puml
```

#### Nhóm chức năng
- **Tài khoản & Kỹ năng**: đăng ký/đăng nhập, cập nhật hồ sơ và bộ kỹ năng.
- **Quản lý Task**: duyệt/lọc/search, ứng tuyển, rút đơn, nhận trực tiếp, bắt đầu/cập nhật/hoàn thành task, xem thống kê ứng tuyển.
- **Ví & Thu nhập**: quản lý ví, nạp tiền qua VNPay, trả phí duy trì, xem thu nhập & lịch sử giao dịch.
- **Hợp tác & Đánh giá**: chat với client, gửi review, nhận thông báo toàn hệ thống.

### 1.3. Admin Use Case Diagram

#### Biểu đồ PlantUML
```plantuml
!include ./uml/use_case_admin.puml
```

#### Nhóm chức năng
- **Giám sát hệ thống**: đăng nhập, xem thống kê tổng quan/thanh toán, broadcast thông báo root.
- **Quản trị Users**: danh sách, chi tiết, cập nhật, xóa, theo dõi người dùng đang online.
- **Quản trị Tasks & Categories**: duyệt, xem, cập nhật trạng thái, xóa task; CRUD category.
- **Payments & Reviews**: danh sách/summary/chi tiết/cập nhật payment (đối soát VNPay), xem transactions, quản lý và kiểm duyệt review.

### 1.4. Liên kết chéo giữa các tác nhân
- Client và Worker **chat trực tiếp**, đồng thời nhận thông báo realtime khi có ứng tuyển/acceptance.
- Luồng thanh toán **Client → Payment Gateway → Worker** (hoặc Worker → Payment Gateway khi nạp ví) được thể hiện trong từng biểu đồ tương ứng.
- Admin quan sát và can thiệp vào mọi thực thể (users, tasks, payments, reviews) nhưng không tham gia trực tiếp các use case của Client/Worker.

---

## 2. BIỂU ĐỒ TUẦN TỰ (Sequence Diagram)

### 2.1. Quy trình Client tạo Task và Worker ứng tuyển

```
Client          Client UI        API Server      TaskService    Database
  |                 |                 |               |              |
  |--Tạo Task------>|                 |               |              |
  |                 |--POST /tasks--->|               |              |
  |                 |                 |--createTask->|              |
  |                 |                 |               |--INSERT----->|
  |                 |                 |               |<--Task ID----|
  |                 |                 |<--Success-----|              |
  |                 |<--Redirect------|               |              |
  |                 |                 |               |              |
  |                 |                 |               |              |
Worker         Worker UI        API Server      TaskService    Database
  |                 |                 |               |              |
  |--Browse Tasks-->|                 |               |              |
  |                 |--GET /tasks---->|               |              |
  |                 |                 |--getTasks---->|              |
  |                 |                 |               |--SELECT----->|
  |                 |                 |               |<--Tasks------|
  |                 |<--Task List-----|               |              |
  |                 |                 |               |              |
  |--View Details-->|                 |               |              |
  |                 |--GET /tasks/:id>|               |              |
  |                 |                 |--getTaskById->|              |
  |                 |                 |               |--SELECT----->|
  |                 |                 |               |<--Task-------|
  |                 |<--Task Details--|               |              |
  |                 |                 |               |              |
  |--Apply--------->|                 |               |              |
  |                 |--POST /apply--->|               |              |
  |                 |                 |--applyToTask->|              |
  |                 |                 |               |--INSERT----->|
  |                 |                 |               |<--App ID-----|
  |                 |                 |<--Success-----|              |
  |                 |<--Success------|               |              |
```

### 2.2. Quy trình Client chấp nhận Application và Worker bắt đầu Task

```
Client          Client UI        API Server      TaskService    Database
  |                 |                 |               |              |
  |--View Apps----->|                 |               |              |
  |                 |--GET /apps----->|               |              |
  |                 |                 |--getApps----->|              |
  |                 |                 |               |--SELECT----->|
  |                 |                 |               |<--Apps-------|
  |                 |<--App List------|               |              |
  |                 |                 |               |              |
  |--Accept-------->|                 |               |              |
  |                 |--POST /accept-->|               |              |
  |                 |                 |--acceptApp--->|              |
  |                 |                 |               |--UPDATE----->|
  |                 |                 |               |--INSERT------>|
  |                 |                 |               |  (assignment)|
  |                 |                 |               |<--Success----|
  |                 |                 |<--Success-----|              |
  |                 |<--Success------|               |              |
  |                 |                 |               |              |
Worker         Worker UI        API Server      TaskService    Database
  |                 |                 |               |              |
  |--View Task----->|                 |               |              |
  |                 |--GET /task----->|               |              |
  |                 |                 |--getTaskById->|              |
  |                 |                 |               |--SELECT----->|
  |                 |                 |               |<--Task-------|
  |                 |<--Task (accepted)|              |              |
  |                 |                 |               |              |
  |--Start Task---->|                 |               |              |
  |                 |--PUT /update--->|               |              |
  |                 |                 |--updateTask--->|              |
  |                 |                 |               |--UPDATE----->|
  |                 |                 |               |  (status)    |
  |                 |                 |               |--UPDATE----->|
  |                 |                 |               |  (started_at)|
  |                 |                 |               |<--Success----|
  |                 |                 |<--Success-----|              |
  |                 |<--Success------|               |              |
```

### 2.3. Quy trình Worker hoàn thành Task và thanh toán

```
Worker         Worker UI        API Server      TaskService    Database
  |                 |                 |               |              |
  |--Confirm------->|                 |               |              |
  |  Completion     |--POST /confirm->|               |              |
  |                 |                 |--confirmComp->|              |
  |                 |                 |               |--UPDATE----->|
  |                 |                 |               |<--Success----|
  |                 |                 |<--Success-----|              |
  |                 |<--Success------|               |              |
  |                 |                 |               |              |
Client          Client UI        API Server      TaskService    Database
  |                 |                 |               |              |
  |--View Task----->|                 |               |              |
  |                 |--GET /task----->|               |              |
  |                 |                 |--getTaskById->|              |
  |                 |                 |               |--SELECT----->|
  |                 |                 |               |<--Task-------|
  |                 |<--Task (completed)|             |              |
  |                 |                 |               |              |
  |--Confirm-------->|                 |               |              |
  |  Payment        |--POST /payment->|               |              |
  |                 |                 |--createPayment|              |
  |                 |                 |               |--INSERT----->|
  |                 |                 |               |  (payment)   |
  |                 |                 |               |--UPDATE----->|
  |                 |                 |               |  (balance)   |
  |                 |                 |               |<--Success----|
  |                 |                 |<--Success-----|              |
  |                 |<--Success------|               |              |
```

### 2.4. Quy trình Chat giữa Client và Worker

```
Client          Client UI        API Server      ChatController  Database
  |                 |                 |               |              |
  |--Open Chat----->|                 |               |              |
  |                 |--GET /conversations>|          |              |
  |                 |                 |--getConvs---->|              |
  |                 |                 |               |--SELECT----->|
  |                 |                 |               |<--Convs------|
  |                 |<--Conversations--|               |              |
  |                 |                 |               |              |
  |--Send Message-->|                 |               |              |
  |                 |--POST /messages>|               |              |
  |                 |                 |--sendMsg----->|              |
  |                 |                 |               |--INSERT----->|
  |                 |                 |               |<--Msg ID-----|
  |                 |                 |<--Success-----|              |
  |                 |<--Success------|               |              |
  |                 |                 |               |              |
Worker         Worker UI        API Server      ChatController  Database
  |                 |                 |               |              |
  |--Receive-------->|                 |               |              |
  |  (Polling/WS)    |--GET /messages->|               |              |
  |                 |                 |--getMessages->|              |
  |                 |                 |               |--SELECT----->|
  |                 |                 |               |<--Messages---|
  |                 |<--New Message---|               |              |
```

---

## 3. BIỂU ĐỒ HOẠT ĐỘNG (Activity Diagram)

### 3.1. Quy trình Lifecycle của Task

```
[Start] → [Client tạo Task]
           ↓
    [Status: 'open']
           ↓
    [Worker xem Task]
           ↓
    [Worker ứng tuyển]
           ↓
    [Status: 'waiting']
           ↓
    [Client xem Applications]
           ↓
    ┌─────────────────┐
    │ Chấp nhận?       │
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Accept]    [Reject]
    │             │
    ↓             ↓
[Status:    [Status:
'accepted'] 'waiting']
    │
    ↓
[Worker bắt đầu Task]
    │
    ↓
[Status: 'in_progress']
    │
    ↓
[Worker cập nhật tiến độ]
    │
    ↓
[Worker xác nhận hoàn thành]
    │
    ↓
[Client xác nhận hoàn thành]
    │
    ↓
[Status: 'completed']
    │
    ↓
[Thanh toán]
    │
    ↓
[Đánh giá]
    │
    ↓
[End]
```

### 3.2. Quy trình Worker ứng tuyển và nhận Task

```
[Start] → [Worker đăng nhập]
           ↓
    [Duyệt danh sách Task]
           ↓
    [Lọc/Search Task]
           ↓
    [Xem chi tiết Task]
           ↓
    ┌─────────────────┐
    │ Phù hợp?         │
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Ứng tuyển]  [Bỏ qua]
    │
    ↓
[Điền thông tin]
    - Proposed Price
    - Cover Letter
    - Estimated Days
    │
    ↓
[Gửi Application]
    │
    ↓
[Status: 'pending']
    │
    ↓
    ┌─────────────────┐
    │ Client chấp nhận?│
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Status:    [Status:
'accepted'] 'rejected']
    │
    ↓
[Task Assignment tạo]
    │
    ↓
[Worker xem Task]
    │
    ↓
[Worker bắt đầu Task]
    │
    ↓
[Status: 'in_progress']
    │
    ↓
[End]
```

### 3.3. Quy trình Thanh toán Task

```
[Start] → [Worker xác nhận hoàn thành]
           ↓
    [worker_confirmed = 1]
           ↓
    [Client xác nhận hoàn thành]
           ↓
    [client_confirmed = 1]
           ↓
    ┌─────────────────┐
    │ Payment Method?  │
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   'app'      'offline'
    │             │
    ↓             ↓
[Kiểm tra    [Client xác nhận
 balance]     thanh toán]
    │             │
    ┌──────┴──────┐
    │             │
   Đủ?        Chưa đủ?
    │             │
    ↓             ↓
[Trừ tiền]   [Yêu cầu nạp]
    │             │
    ↓             │
[Tạo Payment]    │
    │             │
    ↓             │
[Cập nhật        │
 balance]        │
    │             │
    └──────┬──────┘
           │
    [Tạo Transaction]
           │
    [Cập nhật Worker Wallet]
           │
    [Status: 'completed']
           │
    [End]
```

### 3.4. Quy trình Chat giữa Client và Worker

```
[Start] → [User đăng nhập]
           ↓
    [Có Task chung?]
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Tạo/Get    [Không có chat]
 Conversation]
    │
    ↓
[Hiển thị danh sách Chat]
    │
    ↓
[Chọn Conversation]
    │
    ↓
[Load Messages]
    │
    ↓
    ┌─────────────────┐
    │ Gửi tin nhắn?    │
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Nhập nội dung] [Đọc tin nhắn]
    │             │
    ↓             ↓
[Gửi Message]  [Đánh dấu đã đọc]
    │             │
    ↓             ↓
[Lưu vào DB]  [Cập nhật is_read]
    │             │
    └──────┬──────┘
           │
    [Cập nhật UI]
           │
    [End]
```

### 3.5. Quy trình Worker nạp tiền vào ví

```
[Start] → [Worker đăng nhập]
           ↓
    [Vào trang Wallet]
           ↓
    [Chọn nạp tiền]
           ↓
    [Nhập số tiền]
           ↓
    ┌─────────────────┐
    │ Hợp lệ?          │
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Tạo Deposit]  [Hiển thị lỗi]
    │
    ↓
[Generate Order Code]
    │
    ↓
[Chọn Payment Gateway]
    │
    ┌─────────────────┐
    │ VNPay?           │
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Redirect    [Khác]
 VNPay]
    │
    ↓
[User thanh toán]
    │
    ↓
[VNPay Callback]
    │
    ↓
[Verify Payment]
    │
    ┌─────────────────┐
    │ Thành công?      │
    └─────────────────┘
           │
    ┌──────┴──────┐
    │             │
   Yes           No
    │             │
    ↓             ↓
[Cập nhật     [Cập nhật
 status]      status = failed]
    │
    ↓
[Cập nhật balance]
    │
    ↓
[Tạo Transaction]
    │
    ↓
[Thông báo thành công]
    │
    ↓
[End]
```

---

## 4. MÔ TẢ CHI TIẾT CÁC CHỨC NĂNG

### 4.1. Quản lý Task (Client)
- **Tạo Task**: Client điền form (title, description, budget, location, deadline, skills, category)
- **Cập nhật Task**: Chỉ cho phép khi status = 'open'
- **Xóa Task**: Chỉ cho phép khi status = 'open'
- **Xem Applications**: Xem tất cả applications của một task
- **Accept/Reject Application**: Client chọn worker phù hợp

### 4.2. Ứng tuyển Task (Worker)
- **Browse Tasks**: Xem danh sách task với filter (category, budget, location, skills)
- **Apply to Task**: Worker điền proposed_price, cover_letter, estimated_days
- **Withdraw Application**: Worker có thể rút đơn khi status = 'pending'
- **Start Task**: Khi application được accept, worker bắt đầu task
- **Update Progress**: Worker cập nhật actual_unit_amount, completion_images
- **Confirm Completion**: Worker xác nhận đã hoàn thành

### 4.3. Thanh toán
- **Payment Method**: 'app' (thanh toán qua app) hoặc 'offline' (thanh toán trực tiếp)
- **App Payment**: Trừ tiền từ balance của client
- **Offline Payment**: Client xác nhận đã thanh toán
- **Platform Fee**: 15% phí nền tảng
- **Worker Earnings**: Budget - Platform Fee

### 4.4. Chat
- **Conversation**: Tự động tạo khi có task chung giữa client và worker
- **Messages**: Lưu trữ tin nhắn với task_id liên kết
- **Read Status**: Đánh dấu đã đọc tin nhắn
- **Real-time**: Có thể mở rộng với WebSocket

### 4.5. Wallet & Earnings (Worker)
- **Wallet**: Credit balance, Cash balance, Maintenance fee
- **Deposit**: Nạp tiền qua VNPay
- **Maintenance Fee**: Phí duy trì tài khoản
- **Transactions**: Lịch sử giao dịch (deposit, income, fee, payment)

### 4.6. Reviews
- **Eligible Targets**: Chỉ đánh giá được khi task đã completed
- **Rating**: 1-5 sao
- **Comment**: Nhận xét về công việc
- **Tags**: Thẻ phân loại (professional, punctual, etc.)

---

## 5. HƯỚNG DẪN VẼ TRONG WORD

### Cách vẽ Use Case Diagram:
1. Mở Word → Insert → Shapes
2. Vẽ các Actor (hình người) ở bên trái
3. Vẽ các Use Case (hình oval) ở giữa
4. Vẽ đường kết nối (association) giữa Actor và Use Case
5. Vẽ các mối quan hệ (include, extend) giữa Use Cases

### Cách vẽ Sequence Diagram:
1. Vẽ các đối tượng (Object) ở trên cùng
2. Vẽ đường đời (Lifeline) xuống dưới
3. Vẽ các message (mũi tên) giữa các lifeline
4. Vẽ activation box (hình chữ nhật) trên lifeline
5. Ghi chú thời gian và thứ tự

### Cách vẽ Activity Diagram:
1. Vẽ Start node (hình tròn đen)
2. Vẽ các Activity (hình chữ nhật bo góc)
3. Vẽ Decision node (hình thoi) cho điều kiện
4. Vẽ Merge node (hình thoi) để hợp nhất luồng
5. Vẽ End node (hình tròn đen có viền)
6. Vẽ các mũi tên kết nối với label

### Công cụ hỗ trợ:
- **Draw.io** (diagrams.net): Miễn phí, hỗ trợ UML
- **Lucidchart**: Có bản miễn phí
- **PlantUML**: Text-based, có thể export sang hình ảnh
- **Microsoft Visio**: Chuyên nghiệp nhưng có phí

---

## 6. FILE MẪU PLANTUML (Để render tự động)

Bạn có thể sử dụng file PlantUML để tự động render các biểu đồ. Tải extension PlantUML trong VS Code hoặc dùng online editor tại: http://www.plantuml.com/plantuml/

File PlantUML sẽ được tạo riêng nếu cần.

