module.exports = {
  USER_TYPES: {
    CLIENT: 'client',
    WORKER: 'worker',
    ADMIN: 'admin'
  },

  TASK_STATUS: {
    OPEN: 'open',
    ACCEPTED: 'accepted',
    IN_PROGRESS: 'in_progress',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
    DISPUTED: 'disputed',
    PENDING_PAYMENT: 'pending_payment',
    // Legacy support
    WAITING: 'open',
    ASSIGNED: 'accepted'
  },

  APPLICATION_STATUS: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    REJECTED: 'rejected',
    WITHDRAWN: 'withdrawn'
  },

  PAYMENT_STATUS: {
    PENDING: 'pending',
    COMPLETED: 'completed',
    REFUNDED: 'refunded',
    FAILED: 'failed'
  },

  TRANSACTION_TYPES: {
    DEPOSIT: 'deposit',
    WITHDRAWAL: 'withdrawal',
    PAYMENT: 'payment',
    REFUND: 'refund',
    FEE: 'fee'
  },

  NOTIFICATION_TYPES: {
    TASK_ASSIGNED: 'task_assigned',
    PAYMENT_RECEIVED: 'payment_received',
    NEW_MESSAGE: 'new_message',
    NEW_APPLICATION: 'new_application',
    TASK_COMPLETED: 'task_completed',
    REVIEW_RECEIVED: 'review_received',
    TASK_POSTED: 'task_posted',
    PASSWORD_UPDATED: 'password_updated',
    TASK_STATUS_CHANGED: 'task_status_changed',
    TASK_DELETED: 'task_deleted',
    PAYMENT_EXPIRED: 'payment_expired'
  },

  ROOT_NOTIFICATION_ROOM: 'root_notifications',
  ROOT_NOTIFICATION_SEVERITIES: ['info', 'success', 'warning', 'danger'],

  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  PLATFORM_FEE_PERCENT: parseFloat(process.env.PLATFORM_FEE_PERCENT) || 10,

  PAYMENT_METHODS: ['cash', 'bank_transfer', 'momo', 'zalopay', 'card'],

  BANK_ACCOUNT: {
    BANK_NAME: process.env.MB_BANK_NAME || 'MB Bank',
    ACCOUNT_NUMBER: process.env.MB_ACCOUNT_NUMBER || '8893131003',
    ACCOUNT_NAME: process.env.MB_ACCOUNT_NAME || 'Nguyen Ngoc Doan'
  },

  WALLET: {
    WORKER_MIN_BALANCE: parseInt(process.env.WORKER_MIN_BALANCE || '50000', 10),
    LOW_BALANCE_THRESHOLD: parseInt(process.env.WALLET_LOW_BALANCE_THRESHOLD || '150000', 10),
    WORKER_MAINTENANCE_FEE: parseInt(process.env.WORKER_MAINTENANCE_FEE || '1000000', 10) // 1 triệu VNĐ
  },
  
  SERVICE_PRICING_TYPES: {
    HOURLY: 'hourly',
    UNIT: 'unit'
  },
  
  PAYMENT_METHODS_APP: {
    DIRECT: 'direct', // Trực tiếp (tiền mặt/chuyển khoản)
    APP: 'app' // Qua app
  },

  VALIDATION: {
    PASSWORD_MIN_LENGTH: 6,
    PASSWORD_MAX_LENGTH: 128,
    RATING_MIN: 1,
    RATING_MAX: 5
  },

  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 20,
    MAX_LIMIT: 100
  },

  PASSWORD_RESET: {
    OTP_EXPIRY_MINUTES: parseInt(process.env.RESET_OTP_EXPIRY_MINUTES || '10', 10),
    TOKEN_EXPIRY_MINUTES: parseInt(process.env.RESET_TOKEN_EXPIRY_MINUTES || '30', 10),
    MAX_OTP_ATTEMPTS: parseInt(process.env.RESET_MAX_ATTEMPTS || '5', 10)
  }
};