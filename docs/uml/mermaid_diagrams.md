# BIỂU ĐỒ MERMAID - TASKMASTER SYSTEM

File này chứa các biểu đồ Mermaid có thể render trực tiếp trong Markdown hoặc các công cụ hỗ trợ Mermaid.

## 1. USE CASE DIAGRAM

```mermaid
graph TB
    subgraph "TaskMaster System"
        UC1[Đăng ký/Đăng nhập]
        UC2[Quản lý Profile]
        UC3[Tạo Task]
        UC4[Xem danh sách Task]
        UC5[Ứng tuyển Task]
        UC6[Chấp nhận Application]
        UC7[Bắt đầu Task]
        UC8[Xác nhận hoàn thành]
        UC9[Thanh toán Task]
        UC10[Chat]
        UC11[Đánh giá]
        UC12[Quản lý ví]
        UC13[Nạp tiền]
        UC14[Quản lý Users]
        UC15[Quản lý Tasks]
        UC16[Thống kê]
    end
    
    Client --> UC1
    Client --> UC2
    Client --> UC3
    Client --> UC4
    Client --> UC6
    Client --> UC9
    Client --> UC10
    Client --> UC11
    
    Worker --> UC1
    Worker --> UC2
    Worker --> UC4
    Worker --> UC5
    Worker --> UC7
    Worker --> UC8
    Worker --> UC10
    Worker --> UC11
    Worker --> UC12
    Worker --> UC13
    
    Admin --> UC14
    Admin --> UC15
    Admin --> UC16
```

## 2. SEQUENCE DIAGRAM - Task Workflow

```mermaid
sequenceDiagram
    participant C as Client
    participant CU as Client UI
    participant API as API Server
    participant TS as TaskService
    participant DB as Database
    participant W as Worker
    participant WU as Worker UI
    
    C->>CU: Tạo Task
    CU->>API: POST /tasks
    API->>TS: createTask()
    TS->>DB: INSERT task
    DB-->>TS: Task ID
    TS-->>API: Success
    API-->>CU: Success
    CU-->>C: Redirect
    
    W->>WU: Duyệt Tasks
    WU->>API: GET /tasks
    API->>TS: getAvailableTasks()
    TS->>DB: SELECT tasks
    DB-->>TS: Task list
    TS-->>API: Tasks
    API-->>WU: Task list
    
    W->>WU: Ứng tuyển
    WU->>API: POST /tasks/:id/apply
    API->>TS: applyToTask()
    TS->>DB: INSERT application
    DB-->>TS: App ID
    TS-->>API: Success
    API-->>WU: Success
    
    C->>CU: Chấp nhận Application
    CU->>API: POST /applications/:id/accept
    API->>TS: acceptApplication()
    TS->>DB: UPDATE status
    TS->>DB: INSERT assignment
    DB-->>TS: Success
    TS-->>API: Success
    API-->>CU: Success
```

## 3. ACTIVITY DIAGRAM - Task Lifecycle

```mermaid
flowchart TD
    Start([Start]) --> Create[Client tạo Task]
    Create --> Status1[Status: 'open']
    Status1 --> Browse[Worker xem Task]
    Browse --> Apply[Worker ứng tuyển]
    Apply --> Status2[Status: 'waiting']
    Status2 --> ViewApps[Client xem Applications]
    ViewApps --> Decision{Client chấp nhận?}
    
    Decision -->|Yes| Accept[Status: 'accepted']
    Decision -->|No| Reject[Status: 'rejected']
    Reject --> End1([End])
    
    Accept --> Assignment[Tạo Task Assignment]
    Assignment --> ViewTask[Worker xem Task]
    ViewTask --> StartTask[Worker bắt đầu Task]
    StartTask --> Status3[Status: 'in_progress']
    Status3 --> Update[Worker cập nhật tiến độ]
    Update --> ConfirmW[Worker xác nhận hoàn thành]
    ConfirmW --> ConfirmC[Client xác nhận hoàn thành]
    ConfirmC --> Status4[Status: 'completed']
    Status4 --> Payment{Payment Method?}
    
    Payment -->|App| CheckBalance{Đủ tiền?}
    Payment -->|Offline| OfflinePay[Client xác nhận thanh toán]
    
    CheckBalance -->|Yes| Deduct[Trừ tiền từ balance]
    CheckBalance -->|No| RequestDeposit[Yêu cầu nạp tiền]
    RequestDeposit --> End2([End])
    
    Deduct --> CreatePayment[Tạo Payment]
    OfflinePay --> CreatePayment
    CreatePayment --> UpdateWallet[Cập nhật Worker Wallet]
    UpdateWallet --> Review[Đánh giá]
    Review --> End3([End])
```

## 4. ACTIVITY DIAGRAM - Payment Flow

```mermaid
flowchart TD
    Start([Start]) --> ConfirmW[Worker xác nhận hoàn thành]
    ConfirmW --> ConfirmC[Client xác nhận hoàn thành]
    ConfirmC --> CheckMethod{Payment Method?}
    
    CheckMethod -->|App| CheckBalance{Balance đủ?}
    CheckMethod -->|Offline| OfflineConfirm[Client xác nhận đã thanh toán]
    
    CheckBalance -->|Yes| CalculateFee[Tính Platform Fee 15%]
    CheckBalance -->|No| RequestDeposit[Yêu cầu nạp tiền]
    RequestDeposit --> End1([End])
    
    CalculateFee --> CalculateEarnings[Tính Worker Earnings]
    CalculateEarnings --> Deduct[Trừ tiền từ Client balance]
    Deduct --> CreatePayment[Tạo Payment record]
    
    OfflineConfirm --> CreatePayment
    
    CreatePayment --> UpdateWallet[Cập nhật Worker Wallet]
    UpdateWallet --> CreateTxn1[Tạo Transaction payment]
    CreateTxn1 --> CreateTxn2[Tạo Transaction income]
    CreateTxn2 --> UpdateEarnings[Cập nhật total_earnings]
    UpdateEarnings --> Complete[Status: 'completed']
    Complete --> Notify[Thông báo thành công]
    Notify --> End2([End])
```

## 5. SEQUENCE DIAGRAM - Chat System

```mermaid
sequenceDiagram
    participant C as Client
    participant CU as Client UI
    participant API as API Server
    participant CC as ChatController
    participant DB as Database
    participant W as Worker
    participant WU as Worker UI
    
    C->>CU: Mở trang Chat
    CU->>API: GET /conversations
    API->>CC: getConversations(userId)
    CC->>DB: SELECT conversations
    DB-->>CC: Conversations
    CC-->>API: Conversations list
    API-->>CU: Conversations
    CU-->>C: Hiển thị danh sách
    
    C->>CU: Chọn conversation
    CU->>API: GET /messages
    API->>CC: getMessages(conversationId)
    CC->>DB: SELECT messages
    DB-->>CC: Messages
    CC-->>API: Messages
    API-->>CU: Messages
    
    C->>CU: Gửi tin nhắn
    CU->>API: POST /messages
    API->>CC: sendMessage()
    CC->>DB: INSERT message
    DB-->>CC: Message ID
    CC-->>API: Success
    API-->>CU: Success
    
    W->>WU: Polling messages
    WU->>API: GET /messages
    API->>CC: getMessages()
    CC->>DB: SELECT messages
    DB-->>CC: New messages
    CC-->>API: Messages
    API-->>WU: New messages
    WU-->>W: Hiển thị tin nhắn mới
    
    W->>WU: Đánh dấu đã đọc
    WU->>API: PUT /mark-read
    API->>CC: markAsRead()
    CC->>DB: UPDATE is_read=1
    DB-->>CC: Success
    CC-->>API: Success
```

## 6. ACTIVITY DIAGRAM - Worker Deposit Flow

```mermaid
flowchart TD
    Start([Start]) --> Login[Worker đăng nhập]
    Login --> WalletPage[Vào trang Wallet]
    WalletPage --> SelectDeposit[Chọn nạp tiền]
    SelectDeposit --> EnterAmount[Nhập số tiền]
    EnterAmount --> Validate{Tiền hợp lệ?}
    
    Validate -->|No| ShowError[Hiển thị lỗi]
    ShowError --> End1([End])
    
    Validate -->|Yes| CreateDeposit[Tạo Deposit record]
    CreateDeposit --> GenerateCode[Generate Order Code]
    GenerateCode --> SelectGateway{Payment Gateway?}
    
    SelectGateway -->|VNPay| RedirectVNPay[Redirect đến VNPay]
    SelectGateway -->|Khác| OtherGateway[Xử lý gateway khác]
    
    RedirectVNPay --> UserPay[User thanh toán trên VNPay]
    UserPay --> Callback[VNPay Callback]
    Callback --> Verify[Verify Payment]
    Verify --> CheckSuccess{Thành công?}
    
    CheckSuccess -->|Yes| UpdateStatus[Cập nhật status = 'paid']
    CheckSuccess -->|No| UpdateFailed[Cập nhật status = 'failed']
    UpdateFailed --> End2([End])
    
    UpdateStatus --> UpdateBalance[Cập nhật balance]
    UpdateBalance --> CreateTxn[Tạo Transaction]
    CreateTxn --> Notify[Thông báo thành công]
    Notify --> End3([End])
```

## HƯỚNG DẪN SỬ DỤNG

### Trong VS Code:
1. Cài extension "Markdown Preview Mermaid Support"
2. Mở file này và preview (Ctrl+Shift+V)
3. Các biểu đồ sẽ tự động render

### Trong GitHub:
- GitHub tự động render Mermaid diagrams trong Markdown files

### Trong các công cụ khác:
- **Mermaid Live Editor**: https://mermaid.live/
- **Draw.io**: Import Mermaid code
- **Notion, Obsidian**: Hỗ trợ Mermaid natively

### Export sang hình ảnh:
1. Dùng Mermaid CLI: `npm install -g @mermaid-js/mermaid-cli`
2. Chạy: `mmdc -i input.mmd -o output.png`

