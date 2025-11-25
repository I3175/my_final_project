# Structure :

taskmaster/
│── server.js
│── package.json
│── .env
│── README.md
│
├── src/
│   ├── config/
│   │   ├── database.js
│   │   ├── constants.js
│   │   └── swagger.js
│   │
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── roleCheck.js
│   │   ├── validation.js
│   │   └── errorHandler.js
│   │
│   ├── models/
│   │   ├── User.js
│   │   ├── Task.js
│   │   ├── TaskApplication.js
│   │   ├── TaskAssignment.js
│   │   ├── Message.js
│   │   ├── Payment.js
│   │   ├── Review.js
│   │   ├── Category.js
│   │   ├── Skill.js
│   │   ├── WorkerSkill.js
│   │   ├── Notification.js
│   │   └── Transaction.js
│   │
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── chatController.js // quản lý và swagger
│   │   │
│   │   ├── client/
│   │   │   ├── taskController.js
│   │   │   ├── workerController.js
│   │   │   ├── paymentController.js
│   │   │   ├── reviewController.js
│   │   │   
│   │   │
│   │   ├── worker/
│   │   │   ├── taskController.js
│   │   │   ├── profileController.js
│   │   │   ├── earningsController.js
│   │   │   ├── reviewController.js
│   │   │   
│   │   │
│   │   ├── admin/
│   │       ├── userController.js
│   │       ├── taskController.js
│   │       ├── categoryController.js
│   │       ├── paymentController.js
│   │       ├── reviewController.js
│   │       └── statsController.js
│   │
│   ├── routes/
│   │   ├── index.js
│   │   ├── auth.routes.js
│   │   ├── client.routes.js
│   │   ├── worker.routes.js
│   │   ├── chat.routes.js // quản lý routes của chat và chia luồng
│   │   └── admin.routes.js
│   │
│   ├── services/
│   │   ├── authService.js
│   │   ├── taskService.js
│   │   ├── applicationService.js
│   │   ├── paymentService.js
│   │   ├── reviewService.js
│   │   ├── chatService.js // dùng socket.io để realtime (connection: đăng ký ngay khi login thành công rồi get full để thực hiện notify báo status , tạo room join, gửi msg (lưu vào local storage), disconnect) sau khi disconect mới lưu hết vào database; có typing, on off, và chưa đọc
│   │   ├── notificationService.js 
│   │   ├── emailService.js
│   │   ├── matchingService.js
│   │
│   ├── utils/
│       ├── jwt.js
│       ├── validators.js
│       ├── helpers.js
│       ├── logger.js
│       └── constants.js
│
├── public/
│   ├── assets/
│   │   ├── css/
│   │   │   ├── global.css
│   │   │   ├── components.css
│   │   │   └── responsive.css
│   │   ├── js/
│   │   │   ├── api.js
│   │   │   ├── auth.js
│   │   │   ├── utils.js
│   │   │   └── components.js
│   │   └── images/
│   │
│   ├── auth/
│   │   ├── login.html
│   │   ├── register.html
│   │   └── forgot-password.html
│   │
│   ├── client/
│   │   ├── index.html
│   │   │
│   │   ├── tasks/
│   │   │   ├── create.html
│   │   │   ├── list.html
│   │   │   ├── detail.html // từ đây có nút message cho phép client tạo chat với worker
│   │   │   └── applications.html
│   │   │
│   │   ├── workers/
│   │   │   ├── search.html
│   │   │   └── profile.html
│   │   │
│   │   ├── payments/
│   │   │   ├── checkout.html
│   │   │   └── history.html
│   │   │
│   │   ├── messages/
│   │   │   └── chat.html
│   │   │
│   │   ├── reviews/
│   │   │   ├── give.html
│   │   │   └── received.html
│   │   │
│   │   ├── profile/
│   │       ├── settings.html
│   │       └── edit.html
│   │
│   ├── worker/
│   │   ├── index.html
│   │   │
│   │   ├── tasks/
│   │   │   ├── available.html // từ đây có nút message cho phép worker tạo chat với client
│   │   │   ├── my-tasks.html
│   │   │   └── detail.html
│   │   │
│   │   ├── profile/
│   │   │   ├── view.html
│   │   │   ├── edit.html
│   │   │   └── skills.html
│   │   │
│   │   ├── earnings/
│   │   │   ├── overview.html
│   │   │   ├── withdrawal.html
│   │   │   └── history.html
│   │   │
│   │   ├── messages/
│   │   │   └── chat.html
│   │   │
│   │   ├── reviews/
│   │       ├── give.html
│   │       └── received.html
│   │
│   ├── admin/
│       ├── index.html
│       │
│       ├── users/
│       │   ├── clients.html
│       │   ├── workers.html
│       │   └── list.html
│       │
│       ├── tasks/
│       │   ├── list.html
│       │   └── moderation.html
│       │
│       ├── categories/
│       │   └── manage.html
│       │
│       ├── payments/
│       │   └── transactions.html
│       │
│       ├── reviews/
│       │   └── moderation.html
│       │
│       └── reports/
│           ├── analytics.html
│           └── statistics.html
│
├── scripts/
│   ├── setup.js
│   └── seed.js
│
├── tests/
│   ├── auth.test.js
│   ├── task.test.js
│   └── payment.test.js
│
└── docs/
    ├── API.md
    ├── DATABASE.md
    └── WORKFLOW.md
