const crypto = require('crypto');
const db = require('../config/database');
const logger = require('../utils/logger');
const Payment = require('../models/Payment');
const Transaction = require('../models/Transaction');
const WalletDeposit = require('../models/WalletDeposit');
const vnpayConfig = require('../config/vnpay');
const vnpayUtils = require('../utils/vnpay');
const {
  PLATFORM_FEE_PERCENT,
  PAYMENT_STATUS,
  TRANSACTION_TYPES,
  TASK_STATUS,
  USER_TYPES,
  WALLET,
  BANK_ACCOUNT,
  PAYMENT_METHODS_APP
} = require('../config/constants');
const WorkerWallet = require('../models/WorkerWallet');
const AdminWallet = require('../models/AdminWallet');

const MIN_DEPOSIT_AMOUNT = parseInt(process.env.WALLET_MIN_DEPOSIT || '50000', 10);

const buildOrderCode = (userId) => {
  const random = crypto.randomInt(100000, 999999);
  return `${vnpayConfig.orderPrefix}${userId}${Date.now()}${random}`;
};

const parseMetadata = (value) => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
};

const mapDepositResponse = (record) => {
  if (!record) return null;
  const metadata = parseMetadata(record.metadata) || {};
  return {
    id: record.id,
    userId: record.user_id,
    amount: record.amount,
    orderCode: record.order_code,
    provider: record.provider,
    bankCode: record.bank_code,
    status: record.status,
    paymentUrl: record.payment_url,
    expiresAt: record.expires_at,
    paidAt: record.paid_at,
    vnpTransactionNo: record.vnp_transaction_no,
    vnpResponseCode: record.vnp_response_code,
    metadata,
    qrImage: metadata.qrImage || metadata.qrImageUrl || null,
    transferContent: metadata.transferContent || null,
    bank: {
      name: BANK_ACCOUNT.BANK_NAME,
      accountNumber: BANK_ACCOUNT.ACCOUNT_NUMBER,
      accountName: BANK_ACCOUNT.ACCOUNT_NAME
    }
  };
};

class PaymentService {
  calculatePlatformFee(amount) {
    const numericAmount = Number(amount) || 0;
    if (numericAmount <= 0) {
      return 0;
    }
    return Math.round((numericAmount * PLATFORM_FEE_PERCENT) / 100);
  }

  async ensureWorkerCanAccept(workerId, amount) {
    const agreedPrice = Number(amount);

    if (!agreedPrice || agreedPrice <= 0) {
      throw new Error('Giá trị task không hợp lệ để tạo thanh toán');
    }

    const worker = await db.get(
      'SELECT id, balance FROM users WHERE id = ? AND type = ?',
      [workerId, USER_TYPES.WORKER]
    );

    if (!worker) {
      throw new Error('Worker không tồn tại');
    }

    // Get or create worker wallet
    const wallet = await WorkerWallet.findOrCreate(workerId);

    // Check if maintenance fee is paid
    if (wallet.maintenance_fee < WALLET.WORKER_MAINTENANCE_FEE) {
      const remaining = WALLET.WORKER_MAINTENANCE_FEE - wallet.maintenance_fee;
      throw new Error(
        `Cần thanh toán phí duy trì tài khoản. Còn thiếu ${remaining.toLocaleString('vi-VN')}đ (tổng ${WALLET.WORKER_MAINTENANCE_FEE.toLocaleString('vi-VN')}đ).`
      );
    }

    const requiredFee = this.calculatePlatformFee(agreedPrice);
    const minRequired = Math.max(requiredFee, WALLET.WORKER_MIN_BALANCE);

    if (worker.balance < minRequired) {
      throw new Error(
        `Số dư ví không đủ để nhận task. Cần tối thiểu ${minRequired.toLocaleString('vi-VN')}đ, hiện có ${worker.balance.toLocaleString('vi-VN')}đ.`
      );
    }

    return {
      requiredFee,
      balance: worker.balance,
      wallet
    };
  }

  /**
   * Pay maintenance fee for worker
   */
  async payMaintenanceFee(workerId, amount) {
    const worker = await db.get(
      'SELECT id, balance FROM users WHERE id = ? AND type = ?',
      [workerId, USER_TYPES.WORKER]
    );

    if (!worker) {
      throw new Error('Worker không tồn tại');
    }

    const paymentAmount = Number(amount) || WALLET.WORKER_MAINTENANCE_FEE;

    if (paymentAmount <= 0) {
      throw new Error('Số tiền thanh toán không hợp lệ');
    }

    if (worker.balance < paymentAmount) {
      throw new Error(
        `Số dư không đủ. Cần ${paymentAmount.toLocaleString('vi-VN')}đ, hiện có ${worker.balance.toLocaleString('vi-VN')}đ.`
      );
    }

    // Deduct from main balance
    await db.run(
      'UPDATE users SET balance = balance - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [paymentAmount, workerId]
    );

    // Update worker wallet
    const wallet = await WorkerWallet.findOrCreate(workerId);
    await WorkerWallet.update(workerId, {
      maintenance_fee: paymentAmount
    });

    const { balance } = await db.get(
      'SELECT balance FROM users WHERE id = ?',
      [workerId]
    );

    // Create transaction record
    await Transaction.create({
      user_id: workerId,
      type: TRANSACTION_TYPES.FEE,
      amount: paymentAmount,
      balance_after: balance,
      description: `Phí duy trì tài khoản ${paymentAmount.toLocaleString('vi-VN')}đ`
    });

    return {
      success: true,
      maintenance_fee_paid: wallet.maintenance_fee + paymentAmount,
      balance_after: balance
    };
  }

  async createPendingPayment({ taskId, clientId, workerId, amount, paymentMethod = 'direct' }) {
    const existing = await Payment.findByTask(taskId);
    if (existing) {
      return existing;
    }

    // Only calculate platform fee if payment is through app
    const isAppPayment = paymentMethod === PAYMENT_METHODS_APP.APP;
    const platformFee = isAppPayment ? this.calculatePlatformFee(amount) : 0;

    return Payment.create({
      task_id: taskId,
      client_id: clientId,
      worker_id: workerId,
      amount,
      platform_fee: platformFee,
      payment_method: paymentMethod,
      status: PAYMENT_STATUS.PENDING
    });
  }

  /**
   * Create payment with QR code for new task (app payment)
   */
  async createTaskPaymentWithQR({ taskId, clientId, amount, ipAddr = '127.0.0.1' }) {
    // Check if task exists and is pending payment
    const task = await db.get(
      'SELECT id, status, budget, payment_method FROM tasks WHERE id = ? AND client_id = ?',
      [taskId, clientId]
    );

    if (!task) {
      throw new Error('Task not found or access denied');
    }

    if (task.status !== TASK_STATUS.PENDING_PAYMENT) {
      throw new Error('Task is not in pending payment status');
    }

    if (task.payment_method !== PAYMENT_METHODS_APP.APP) {
      throw new Error('Task is not set for app payment');
    }

    // Check if payment already exists
    let payment = await Payment.findByTask(taskId);
    
    if (payment && payment.status === PAYMENT_STATUS.COMPLETED) {
      throw new Error('Payment already completed');
    }

    // Calculate amount (10% discount from budget)
    const paymentAmount = Number(amount) || (Number(task.budget) * 0.9);
    const platformFee = this.calculatePlatformFee(paymentAmount);

    // logger.info('Payment createTaskPaymentWithQR - Amount Calculation', {
    //   taskId,
    //   taskBudget: task.budget,
    //   inputAmount: amount,
    //   inputAmountType: typeof amount,
    //   calculatedAmount: paymentAmount,
    //   calculatedAmountType: typeof paymentAmount,
    //   platformFee,
    //   discount: '10%'
    // });

    if (!vnpayConfig.enabled()) {
      throw new Error('Chưa cấu hình VNPay. Vui lòng liên hệ quản trị viên.');
    }

    // Generate order code for task payment
    const orderCode = buildOrderCode(clientId);
    const orderInfo = `Thanh toan task ${taskId}`; // Removed # symbol, will be sanitized
    
    // Prepare VNPay data
    const vnpayData = {
      amount: paymentAmount,
      orderId: orderCode,
      orderInfo: orderInfo,
      orderType: 'other',
      ipAddr: ipAddr
    };
    
    // logger.info('Payment createTaskPaymentWithQR - VNPay Data', {
    //   taskId,
    //   vnpayData: {
    //     ...vnpayData,
    //     amount: paymentAmount,
    //     amountInCents: Math.round(paymentAmount * 100),
    //     amountType: typeof paymentAmount
    //   },
    //   orderCode,
    //   orderInfo
    // });
    
    // Create VNPay payment URL
    const paymentUrl = vnpayUtils.createPaymentUrl(vnpayData);
    
    // Parse URL to verify what VNPay will receive
    const urlObj = new URL(paymentUrl);
    const vnpayParams = {};
    urlObj.searchParams.forEach((value, key) => {
      vnpayParams[key] = value;
    });
    
    // logger.info('Payment createTaskPaymentWithQR - VNPay URL Created', {
    //   taskId,
    //   paymentUrlLength: paymentUrl.length,
    //   vnpayParams: {
    //     ...vnpayParams,
    //     vnp_Amount: vnpayParams.vnp_Amount,
    //     vnp_AmountValue: Number(vnpayParams.vnp_Amount),
    //     vnp_AmountInVND: Number(vnpayParams.vnp_Amount) / 100,
    //     vnp_TxnRef: vnpayParams.vnp_TxnRef,
    //     vnp_OrderInfo: vnpayParams.vnp_OrderInfo
    //   }
    // });

    const expiresAt = new Date(Date.now() + vnpayConfig.expireInMinutes * 60 * 1000).toISOString();

    // Create or update payment record
    if (!payment) {
      payment = await Payment.create({
        task_id: taskId,
        client_id: clientId,
        worker_id: null, // No worker assigned yet
        amount: paymentAmount,
        platform_fee: platformFee,
        payment_method: PAYMENT_METHODS_APP.APP,
        status: PAYMENT_STATUS.PENDING,
        transaction_id: orderCode
      });
    } else {
      await Payment.update(payment.id, {
        amount: paymentAmount,
        platform_fee: platformFee,
        transaction_id: orderCode
      });
      payment = await Payment.findById(payment.id);
    }

    // Return payment info with VNPay URL
    return {
      payment: {
        id: payment.id,
        taskId: payment.task_id,
        amount: payment.amount,
        platformFee: payment.platform_fee,
        status: payment.status,
        orderCode: orderCode
      },
      paymentUrl: paymentUrl,
      expiresAt: expiresAt,
      orderInfo: orderInfo
    };
  }

  async recordClientPayment(taskId, clientId, payload = {}) {
    const assignment = await db.get(
      `SELECT 
        ta.*,
        t.client_id,
        t.title as task_title,
        t.payment_method as task_payment_method,
        w.full_name as worker_name
      FROM task_assignments ta
      JOIN tasks t ON ta.task_id = t.id
      JOIN users w ON ta.worker_id = w.id
      WHERE ta.task_id = ?`,
      [taskId]
    );

    if (!assignment) {
      throw new Error('Task chưa được giao cho worker nào');
    }

    if (assignment.client_id !== clientId) {
      throw new Error('Bạn không có quyền xác nhận thanh toán cho task này');
    }

    if (!assignment.worker_confirmed) {
      throw new Error('Worker chưa xác nhận hoàn thành task này');
    }

    // Get payment method from task or payload
    const paymentMethod = payload.payment_method || assignment.task_payment_method || PAYMENT_METHODS_APP.DIRECT;
    const isAppPayment = paymentMethod === PAYMENT_METHODS_APP.APP;

    // If app payment, require completion images
    if (isAppPayment) {
      const task = await db.get('SELECT completion_images FROM tasks WHERE id = ?', [taskId]);
      if (!task.completion_images) {
        throw new Error('Thanh toán qua app yêu cầu worker phải upload ảnh hoàn thành công việc trước');
      }
    }

    // Calculate final amount (use actual_unit_amount if available for unit pricing)
    const task = await db.get(
      'SELECT pricing_type, unit_amount, actual_unit_amount, hours FROM tasks WHERE id = ?',
      [taskId]
    );

    let paymentAmount = Number(payload.amount || assignment.agreed_price);
    
    // If unit pricing and actual_unit_amount is set, recalculate
    if (task.pricing_type === 'unit' && task.actual_unit_amount) {
      // Recalculate based on actual units
      const service = await db.get(
        'SELECT price_per_unit FROM services s JOIN tasks t ON s.id = t.service_id WHERE t.id = ?',
        [taskId]
      );
      if (service) {
        paymentAmount = Number(task.actual_unit_amount) * Number(service.price_per_unit);
      }
    }

    if (!paymentAmount || paymentAmount <= 0) {
      throw new Error('Số tiền thanh toán không hợp lệ');
    }

    let payment = await Payment.findByTask(taskId);
    if (!payment) {
      payment = await this.createPendingPayment({
        taskId,
        clientId,
        workerId: assignment.worker_id,
        amount: paymentAmount,
        paymentMethod: paymentMethod
      });
    }

    if (payment.status === PAYMENT_STATUS.COMPLETED) {
      return payment;
    }

    // Recalculate platform fee based on payment method
    const platformFee = isAppPayment ? this.calculatePlatformFee(paymentAmount) : 0;

    await Payment.update(payment.id, {
      amount: paymentAmount,
      platform_fee: platformFee,
      payment_method: paymentMethod,
      status: PAYMENT_STATUS.COMPLETED,
      paid_at: payload.paid_at || new Date().toISOString(),
      transaction_id: payload.reference || payload.transaction_id || payment.transaction_id || null
    });

    const updatedPayment = await Payment.findById(payment.id);

    // Update worker wallet (worker receives 90% - amount minus platform fee)
    await this.updateWorkerWalletAfterPayment({
      workerId: assignment.worker_id,
      payment: updatedPayment,
      isAppPayment
    });

    // Charge platform fee and add to admin wallet only for app payments
    if (isAppPayment && updatedPayment.platform_fee > 0) {
      // Deduct platform fee from worker
      await this.chargeWorkerPlatformFee({
        workerId: assignment.worker_id,
        feeAmount: updatedPayment.platform_fee,
        paymentId: updatedPayment.id,
        description: `Phí nền tảng cho task "${assignment.task_title}"`
      });

      // Add commission to admin wallet (10% of payment)
      await AdminWallet.addCommission(updatedPayment.platform_fee);
      
      // Add total revenue to admin wallet (full payment amount for tracking)
      await AdminWallet.addRevenue(updatedPayment.amount);

      // Record transaction for admin (commission income)
      // Find first admin user to associate transaction
      const adminUser = await db.get("SELECT id FROM users WHERE type = 'admin' LIMIT 1");
      if (adminUser) {
        await Transaction.create({
          user_id: adminUser.id,
          type: 'income',
          amount: updatedPayment.platform_fee,
          description: `Hoa hồng từ task "${assignment.task_title}" (Task #${taskId})`,
          reference_id: updatedPayment.id
        });
      }
    }

    const notificationService = require('./notificationService');
    await notificationService.notifyPayment(assignment.worker_id, paymentAmount);

    await db.run(
      `UPDATE task_assignments 
       SET completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP), client_confirmed = 1 
       WHERE task_id = ?`,
      [taskId]
    );

    await db.run(
      'UPDATE tasks SET status = ? WHERE id = ?',
      [TASK_STATUS.COMPLETED, taskId]
    );

    return updatedPayment;
  }

  async updateWorkerWalletAfterPayment({ workerId, payment, isAppPayment }) {
    const wallet = await WorkerWallet.findOrCreate(workerId);
    
    const updates = {
      total_earnings: payment.amount
    };

    let amountToAdd = 0;
    if (isAppPayment) {
      // App payment: add to credit_balance (after platform fee)
      const netAmount = payment.amount - payment.platform_fee;
      updates.credit_balance = netAmount;
      amountToAdd = netAmount;
    } else {
      // Direct payment: add to cash_balance
      updates.cash_balance = payment.amount;
      amountToAdd = payment.amount;
    }

    await WorkerWallet.update(workerId, updates);
    
    // Add to worker's main balance (số dư ví)
    await db.run(
      'UPDATE users SET balance = balance + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [amountToAdd, workerId]
    );
  }

  async chargeWorkerPlatformFee({ workerId, feeAmount, paymentId, description }) {
    if (!feeAmount || feeAmount <= 0) {
      return null;
    }

    // Deduct from worker's main balance
    await db.run(
      'UPDATE users SET balance = balance - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [feeAmount, workerId]
    );

    // Also deduct from worker wallet credit_balance
    await WorkerWallet.update(workerId, {
      credit_balance: -feeAmount
    });

    const { balance } = await db.get(
      'SELECT balance FROM users WHERE id = ?',
      [workerId]
    );

    return Transaction.create({
      user_id: workerId,
      type: TRANSACTION_TYPES.FEE,
      amount: feeAmount,
      balance_after: balance,
      reference_id: paymentId,
      description: description || 'Khấu trừ phí nền tảng'
    });
  }

  async getClientPayments(clientId, filters = {}) {
    return Payment.listByClient(clientId, filters);
  }

  async getWorkerPayments(workerId, filters = {}) {
    return Payment.listByWorker(workerId, filters);
  }

  async getWorkerWalletSummary(workerId) {
    const worker = await db.get(
      'SELECT id, full_name, balance FROM users WHERE id = ? AND type = ?',
      [workerId, USER_TYPES.WORKER]
    );

    if (!worker) {
      throw new Error('Worker không tồn tại');
    }

    // Get worker wallet
    const wallet = await WorkerWallet.findOrCreate(workerId);

    const pending = await db.get(
      `SELECT 
        COUNT(*) as count,
        COALESCE(SUM(platform_fee), 0) as total_fee,
        COALESCE(SUM(amount), 0) as total_amount
      FROM payments
      WHERE worker_id = ? AND status = ?`,
      [workerId, PAYMENT_STATUS.PENDING]
    );

    const completed = await db.get(
      `SELECT 
        COUNT(*) as count,
        COALESCE(SUM(amount), 0) as total_amount
      FROM payments
      WHERE worker_id = ? AND status = ?`,
      [workerId, PAYMENT_STATUS.COMPLETED]
    );

    const deposits = await db.get(
      `SELECT COALESCE(SUM(amount), 0) as total 
       FROM transactions 
       WHERE user_id = ? AND type = ?`,
      [workerId, TRANSACTION_TYPES.DEPOSIT]
    );

    const fees = await db.get(
      `SELECT COALESCE(SUM(amount), 0) as total 
       FROM transactions 
       WHERE user_id = ? AND type = ?`,
      [workerId, TRANSACTION_TYPES.FEE]
    );

    const recentTransactions = await db.query(
      `SELECT *
       FROM transactions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 5`,
      [workerId]
    );

    const maintenanceFeeRequired = WALLET.WORKER_MAINTENANCE_FEE;
    const maintenanceFeePaid = wallet.maintenance_fee || 0;
    const maintenanceFeeRemaining = Math.max(0, maintenanceFeeRequired - maintenanceFeePaid);

    return {
      balance: worker.balance,
      wallet: {
        credit_balance: wallet.credit_balance || 0,
        cash_balance: wallet.cash_balance || 0,
        maintenance_fee: maintenanceFeePaid,
        maintenance_fee_required: maintenanceFeeRequired,
        maintenance_fee_remaining: maintenanceFeeRemaining,
        maintenance_fee_paid: maintenanceFeePaid >= maintenanceFeeRequired,
        operating_capital: wallet.operating_capital || 0,
        total_earnings: wallet.total_earnings || 0
      },
      pending_fees: pending.total_fee,
      pending_payments: pending.count,
      pending_amount: pending.total_amount,
      completed_payments: completed.count,
      completed_amount: completed.total_amount,
      total_deposited: deposits.total,
      total_fee_paid: fees.total,
      low_balance: worker.balance < WALLET.LOW_BALANCE_THRESHOLD,
      min_required: WALLET.WORKER_MIN_BALANCE,
      recent_transactions: recentTransactions
    };
  }

  async getWorkerTransactions(workerId, filters = {}) {
    return Transaction.listByUser(workerId, filters);
  }

  async createDeposit(workerId, payload = {}, meta = {}) {
    const amount = Number(payload.amount);
    if (!amount || amount <= 0) {
      throw new Error('Số tiền nạp không hợp lệ');
    }

    if (amount < MIN_DEPOSIT_AMOUNT) {
      throw new Error(`Số tiền nạp tối thiểu là ${MIN_DEPOSIT_AMOUNT.toLocaleString('vi-VN')}đ`);
    }

    if (!vnpayConfig.enabled()) {
      throw new Error('Chưa cấu hình VNPay. Vui lòng liên hệ quản trị viên.');
    }

    const orderCode = buildOrderCode(workerId);
    const orderInfo = `Nap tien vao vi ${orderCode}`; // Removed # symbol, will be sanitized
    
    // Create VNPay payment URL
    const paymentUrl = vnpayUtils.createPaymentUrl({
      amount,
      orderId: orderCode,
      orderInfo: orderInfo,
      orderType: 'other',
      ipAddr: meta.ip || '127.0.0.1'
    });

    const expiresAt = new Date(Date.now() + vnpayConfig.expireInMinutes * 60 * 1000).toISOString();

    const deposit = await WalletDeposit.create({
      user_id: workerId,
      amount,
      order_code: orderCode,
      provider: 'vnpay',
      bank_code: null,
      payment_url: paymentUrl,
      expires_at: expiresAt,
      metadata: {
        method: payload.method || 'vnpay',
        orderInfo: orderInfo,
        reference: payload.reference || null,
        source_ip: meta.ip || '127.0.0.1'
      }
    });

    return mapDepositResponse(deposit);
  }

  async getDepositStatus(workerId, orderCode) {
    if (!orderCode) {
      throw new Error('Thiếu mã giao dịch');
    }

    const deposit = await WalletDeposit.findByOrderCode(orderCode);
    if (!deposit || deposit.user_id !== workerId) {
      throw new Error('Không tìm thấy phiên nạp tiền');
    }

    return mapDepositResponse(deposit);
  }


  /**
   * Handle VNPay return URL (redirect after payment)
   */
  async handleVnpayReturn(params = {}, rawQueryString = null) {
    // Verify signature
    if (!vnpayUtils.verifyReturnData(params, rawQueryString)) {
      throw new Error('Chữ ký VNPay không hợp lệ');
    }

    const orderId = vnpayUtils.extractOrderId(params);
    if (!orderId) {
      throw new Error('Không tìm thấy mã đơn hàng');
    }

    const isSuccess = vnpayUtils.isPaymentSuccess(params);
    const amount = vnpayUtils.getPaymentAmount(params);
    const transactionRef = vnpayUtils.extractTransactionRef(params);

    // Check if this is a task payment (find by transaction_id, regardless of status)
    let taskPayment = await db.get(
      'SELECT * FROM payments WHERE transaction_id = ?',
      [orderId]
    );

    // If not found by transaction_id, try to find by task_id from orderInfo
    // OrderInfo format: "Thanh toan task {taskId}"
    if (!taskPayment && params.vnp_OrderInfo) {
      const orderInfoMatch = params.vnp_OrderInfo.match(/task\s+(\d+)/i);
      if (orderInfoMatch) {
        const taskId = parseInt(orderInfoMatch[1], 10);
        if (taskId) {
          taskPayment = await Payment.findByTask(taskId);
          // If found, update transaction_id to match the orderId from VNPay
          if (taskPayment && taskPayment.status === PAYMENT_STATUS.PENDING) {
            await Payment.update(taskPayment.id, {
              transaction_id: orderId
            });
            taskPayment = await Payment.findById(taskPayment.id);
          }
        }
      }
    }

    if (taskPayment) {
      // If payment already completed, just return success
      if (taskPayment.status === PAYMENT_STATUS.COMPLETED) {
        return {
          type: 'task_payment',
          paymentId: taskPayment.id,
          taskId: taskPayment.task_id,
          status: 'completed',
          message: 'Đã thanh toán trước đó'
        };
      }

      if (!isSuccess) {
        // Update payment status to failed
        await Payment.update(taskPayment.id, {
          status: PAYMENT_STATUS.FAILED
        });

        return {
          type: 'task_payment',
          paymentId: taskPayment.id,
          taskId: taskPayment.task_id,
          status: 'failed',
          message: params.vnp_ResponseCode || 'Payment failed'
        };
      }

      // Verify amount
      if (amount !== Math.round(Number(taskPayment.amount))) {
        throw new Error('Số tiền thanh toán không khớp');
      }

      // Parse payment date from VNPay (if available)
      const paidAt = params.vnp_PayDate 
        ? vnpayUtils.parseVNPayDate(params.vnp_PayDate) 
        : new Date().toISOString();

      // Use VNPay transaction number if available, otherwise use order code
      const finalTransactionId = transactionRef || orderId;

      // Update payment status
      await Payment.update(taskPayment.id, {
        status: PAYMENT_STATUS.COMPLETED,
        paid_at: paidAt,
        transaction_id: finalTransactionId
      });

      const updatedPayment = await Payment.findById(taskPayment.id);

      // Get task info before updating
      const task = await db.get('SELECT id, title, client_id, status FROM tasks WHERE id = ?', [taskPayment.task_id]);
      
      if (!task) {
        throw new Error('Task not found');
      }

      // Update task status to open (publish task) if not already open
      if (task.status !== TASK_STATUS.OPEN) {
        await db.run(
          'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [TASK_STATUS.OPEN, taskPayment.task_id]
        );
      }

      // Notify client
      const notificationService = require('./notificationService');
      await notificationService.create(
        task.client_id,
        'task_posted',
        'Thanh toán thành công',
        `Task "${task.title}" đã được thanh toán và đăng lên thành công`,
        `/client/tasks/${taskPayment.task_id}`
      );

      // Emit real-time update
      const socketConfig = require('../config/socket');
      socketConfig.emitPaymentUpdate(task.client_id, {
        paymentId: updatedPayment.id,
        taskId: taskPayment.task_id,
        status: 'completed',
        amount: updatedPayment.amount,
        paidAt: updatedPayment.paid_at
      });
      
      socketConfig.emitTaskUpdate(task.client_id, {
        taskId: taskPayment.task_id,
        status: 'open'
      });

      return {
        type: 'task_payment',
        paymentId: taskPayment.id,
        taskId: taskPayment.task_id,
        status: 'completed'
      };
    }

    // Otherwise, handle as wallet deposit
    const deposit = await WalletDeposit.findByOrderCode(orderId);
    if (!deposit) {
      throw new Error('Không tìm thấy đơn nạp tiền tương ứng');
    }

    if (deposit.status === 'paid') {
      return {
        type: 'wallet_deposit',
        depositId: deposit.id,
        status: 'completed',
        message: 'Đã thanh toán trước đó'
      };
    }

    if (!isSuccess) {
      return {
        type: 'wallet_deposit',
        depositId: deposit.id,
        status: 'failed',
        message: params.vnp_ResponseCode || 'Payment failed'
      };
    }

    // Verify amount
    if (amount !== Math.round(Number(deposit.amount))) {
      throw new Error('Số tiền thanh toán không khớp với đơn nạp');
    }

    // Parse payment date from VNPay (if available)
    const paidAt = params.vnp_PayDate 
      ? vnpayUtils.parseVNPayDate(params.vnp_PayDate) 
      : new Date().toISOString();

    const metadata = {
      ...(parseMetadata(deposit.metadata) || {}),
      providerPayload: params,
      providerTransaction: transactionRef,
      confirmedAt: paidAt,
      source: 'vnpay_return'
    };

    const updated = await this.applyDepositSuccess(
      deposit,
      {
        provider_transaction: transactionRef,
        bank_code: null,
        paid_at: paidAt,
        metadata,
        description: `Nạp ví qua VNPay #${orderId}`,
        response_code: params.vnp_ResponseCode || '00'
      },
      'vnpay_return'
    );

    return {
      type: 'wallet_deposit',
      depositId: updated.id,
      status: 'completed'
    };
  }

  /**
   * Handle VNPay IPN (Instant Payment Notification)
   */
  async handleVnpayIpn(params = {}) {
    // Verify signature
    if (!vnpayUtils.verifyReturnData(params)) {
      throw new Error('Chữ ký VNPay IPN không hợp lệ');
    }

    const orderId = vnpayUtils.extractOrderId(params);
    if (!orderId) {
      throw new Error('Không tìm thấy mã đơn hàng');
    }

    const isSuccess = vnpayUtils.isPaymentSuccess(params);
    const amount = vnpayUtils.getPaymentAmount(params);
    const transactionRef = vnpayUtils.extractTransactionRef(params);

    // Check if this is a task payment
    let taskPayment = await db.get(
      'SELECT * FROM payments WHERE transaction_id = ? AND status = ?',
      [orderId, PAYMENT_STATUS.PENDING]
    );

    if (taskPayment) {
      if (!isSuccess) {
        return {
          type: 'task_payment',
          paymentId: taskPayment.id,
          taskId: taskPayment.task_id,
          status: 'failed'
        };
      }

      // Verify amount
      if (amount !== Math.round(Number(taskPayment.amount))) {
        throw new Error('Số tiền thanh toán không khớp');
      }

      // Parse payment date from VNPay (if available)
      const paidAt = params.vnp_PayDate 
        ? vnpayUtils.parseVNPayDate(params.vnp_PayDate) 
        : new Date().toISOString();

      // Use VNPay transaction number if available, otherwise use order code
      const finalTransactionId = transactionRef || orderId;

      // Update payment status (only if still pending)
      if (taskPayment.status === PAYMENT_STATUS.PENDING) {
        await Payment.update(taskPayment.id, {
          status: PAYMENT_STATUS.COMPLETED,
          paid_at: paidAt,
          transaction_id: finalTransactionId
        });

        const updatedPayment = await Payment.findById(taskPayment.id);

        // Update task status to open
        await db.run(
          'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [TASK_STATUS.OPEN, taskPayment.task_id]
        );

        // Notify client
        const task = await db.get('SELECT title, client_id FROM tasks WHERE id = ?', [taskPayment.task_id]);
        if (task) {
          const notificationService = require('./notificationService');
          await notificationService.create(
            task.client_id,
            'task_posted',
            'Thanh toán thành công',
            `Task "${task.title}" đã được thanh toán và đăng lên thành công`,
            `/client/tasks/${taskPayment.task_id}`
          );

          // Emit real-time update
          const socketConfig = require('../config/socket');
          socketConfig.emitPaymentUpdate(task.client_id, {
            paymentId: updatedPayment.id,
            taskId: taskPayment.task_id,
            status: 'completed',
            amount: updatedPayment.amount,
            paidAt: updatedPayment.paid_at
          });
          
          socketConfig.emitTaskUpdate(task.client_id, {
            taskId: taskPayment.task_id,
            status: 'open'
          });
        }
      }

      return {
        type: 'task_payment',
        paymentId: taskPayment.id,
        taskId: taskPayment.task_id,
        status: 'completed'
      };
    }

    // Otherwise, handle as wallet deposit
    const deposit = await WalletDeposit.findByOrderCode(orderId);
    if (!deposit) {
      throw new Error('Không tìm thấy đơn nạp tiền tương ứng');
    }

    if (deposit.status === 'paid') {
      return {
        type: 'wallet_deposit',
        depositId: deposit.id,
        status: 'completed'
      };
    }

    if (!isSuccess) {
      return {
        type: 'wallet_deposit',
        depositId: deposit.id,
        status: 'failed'
      };
    }

    // Verify amount
    if (amount !== Math.round(Number(deposit.amount))) {
      throw new Error('Số tiền thanh toán không khớp với đơn nạp');
    }

    // Parse payment date from VNPay (if available)
    const paidAt = params.vnp_PayDate 
      ? vnpayUtils.parseVNPayDate(params.vnp_PayDate) 
      : new Date().toISOString();

    const metadata = {
      ...(parseMetadata(deposit.metadata) || {}),
      providerPayload: params,
      providerTransaction: transactionRef,
      confirmedAt: paidAt,
      source: 'vnpay_ipn'
    };

    const updated = await this.applyDepositSuccess(
      deposit,
      {
        provider_transaction: transactionRef,
        bank_code: null,
        paid_at: paidAt,
        metadata,
        description: `Nạp ví qua VNPay #${orderId}`,
        response_code: params.vnp_ResponseCode || '00'
      },
      'vnpay_ipn'
    );

    return {
      type: 'wallet_deposit',
      depositId: updated.id,
      status: 'completed'
    };
  }

  /**
   * Check and cancel expired task payments
   */
  async checkAndCancelExpiredPayments() {
    const now = new Date().toISOString();
    
    // Find payments that are expired (created more than 15 minutes ago and still pending)
    const expiredPayments = await db.query(
      `SELECT p.*, t.title as task_title, t.client_id 
       FROM payments p
       JOIN tasks t ON p.task_id = t.id
       WHERE p.status = ? 
       AND p.payment_method = ?
       AND t.status = ?
       AND datetime(p.created_at, '+15 minutes') < datetime(?)
       AND p.worker_id IS NULL`,
      [PAYMENT_STATUS.PENDING, PAYMENT_METHODS_APP.APP, TASK_STATUS.PENDING_PAYMENT, now]
    );

    const notificationService = require('./notificationService');
    
    for (const payment of expiredPayments) {
      // Cancel payment
      await Payment.update(payment.id, {
        status: PAYMENT_STATUS.FAILED
      });

      // Cancel task
      await db.run(
        'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [TASK_STATUS.CANCELLED, payment.task_id]
      );

      // Notify client
      await notificationService.notifyPaymentExpired(
        payment.client_id,
        payment.task_id,
        payment.task_title
      );
    }

    return expiredPayments.length;
    }

  async applyDepositSuccess(deposit, context = {}, source = 'system') {
    const payDate = context.paid_at ? new Date(context.paid_at).toISOString() : new Date().toISOString();

    await db.run(
      'UPDATE users SET balance = balance + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [deposit.amount, deposit.user_id]
    );

    const { balance } = await db.get('SELECT balance FROM users WHERE id = ?', [deposit.user_id]);

    await Transaction.create({
      user_id: deposit.user_id,
      type: TRANSACTION_TYPES.DEPOSIT,
      amount: deposit.amount,
      balance_after: balance,
      reference_id: deposit.id,
        description: context.description || `Nạp ví qua VNPay #${deposit.order_code}`
    });

    const mergedMetadata = {
      ...(parseMetadata(deposit.metadata) || {}),
      ...(context.metadata || {}),
      lastSource: source
    };

    return WalletDeposit.markPaid(deposit.id, {
      vnp_transaction_no: context.provider_transaction || null,
      vnp_response_code: context.response_code || '00',
      paid_at: payDate,
      bank_code: context.bank_code || deposit.bank_code,
      metadata: mergedMetadata
    });
  }
}

module.exports = new PaymentService();

