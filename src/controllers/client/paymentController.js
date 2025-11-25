const paymentService = require('../../services/paymentService');

/**
 * Ghi nhận việc client đã thanh toán trực tiếp cho worker.
 */
const recordTaskPayment = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const payment = await paymentService.recordClientPayment(
      taskId,
      req.user.id,
      req.body || {}
    );

    res.json({
      success: true,
      message: 'Đã ghi nhận thanh toán. Phí nền tảng sẽ được khấu trừ từ ví của worker.',
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Lấy lịch sử thanh toán cho client.
 */
const getPaymentHistory = async (req, res, next) => {
  try {
    const result = await paymentService.getClientPayments(req.user.id, req.query);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Tạo payment với QR code cho task mới (app payment)
 */
const createTaskPayment = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { amount } = req.body;
    const logger = require('../utils/logger');
    
    // Log raw data from FE
    logger.info('Payment createTaskPayment - FE Request Data', {
      taskId: taskId,
      rawBody: req.body,
      amount: amount,
      amountType: typeof amount,
      amountValue: JSON.stringify(amount),
      headers: {
        'content-type': req.headers['content-type'],
        'user-agent': req.headers['user-agent']
      }
    });
    
    // Get client IP from request
    const clientIp = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress || '127.0.0.1';
    const cleanIp = clientIp.split(',')[0].trim(); // Handle x-forwarded-for with multiple IPs
    
    // Process amount
    let processedAmount = null;
    if (amount !== null && amount !== undefined && amount !== '') {
      // Clean and parse amount
      const cleanAmount = String(amount)
        .replace(/[,\s]/g, '') // Remove commas and spaces
        .replace(/VND/gi, '') // Remove VND suffix
        .trim();
      processedAmount = parseFloat(cleanAmount);
      if (isNaN(processedAmount)) {
        processedAmount = null;
      }
    }
    
    logger.info('Payment createTaskPayment - Processed Data', {
      taskId: parseInt(taskId),
      clientId: req.user.id,
      rawAmount: amount,
      processedAmount: processedAmount,
      processedAmountType: typeof processedAmount,
      ipAddr: cleanIp
    });
    
    const result = await paymentService.createTaskPaymentWithQR({
      taskId: parseInt(taskId),
      clientId: req.user.id,
      amount: processedAmount,
      ipAddr: cleanIp
    });

    res.json({
      success: true,
      message: 'Đã tạo link thanh toán. Vui lòng nhấn nút để chuyển đến trang thanh toán VNPay.',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Lấy thông tin payment cho task (để hiển thị QR code)
 */
const getTaskPayment = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const db = require('../../config/database');
    const Payment = require('../../models/Payment');
    
    // Check for expired payments first
    await paymentService.checkAndCancelExpiredPayments();
    
    const task = await db.get(
      'SELECT id, title, status, payment_method, budget FROM tasks WHERE id = ? AND client_id = ?',
      [taskId, req.user.id]
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found or access denied'
      });
    }

    // If task was cancelled due to expired payment
    if (task.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Task đã bị hủy do thanh toán hết hạn'
      });
    }

    let payment = await Payment.findByTask(taskId);
    
    // If payment doesn't exist but task is pending payment, create it
    if (!payment && task.status === 'pending_payment' && task.payment_method === 'app') {
      // Get client IP from request
      const clientIp = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress || '127.0.0.1';
      const cleanIp = clientIp.split(',')[0].trim();
      
      const result = await paymentService.createTaskPaymentWithQR({
        taskId: parseInt(taskId),
        clientId: req.user.id,
        amount: null, // Will use budget * 0.9
        ipAddr: cleanIp
      });
      return res.json({
        success: true,
        data: {
          ...result,
          task: {
            id: task.id,
            title: task.title
          }
        }
      });
    }

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    // If payment exists but no QR code, regenerate it
    if (payment.status === 'pending' && payment.payment_method === 'app') {
      // Get client IP from request
      const clientIp = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress || '127.0.0.1';
      const cleanIp = clientIp.split(',')[0].trim();
      
      const result = await paymentService.createTaskPaymentWithQR({
        taskId: parseInt(taskId),
        clientId: req.user.id,
        amount: payment.amount,
        ipAddr: cleanIp
      });
      return res.json({
        success: true,
        data: {
          ...result,
          task: {
            id: task.id,
            title: task.title
          }
        }
      });
    }

    // If payment is pending, generate payment URL
    let paymentUrl = null;
    let expiresAt = null;
    let orderInfo = null;
    
    if (payment.status === 'pending' && payment.payment_method === 'app' && payment.transaction_id) {
      const vnpayUtils = require('../../utils/vnpay');
      const vnpayConfig = require('../../config/vnpay');
      
      // Get client IP from request if available
      const clientIp = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress || '127.0.0.1';
      const cleanIp = clientIp.split(',')[0].trim(); // Handle x-forwarded-for with multiple IPs
      
      paymentUrl = vnpayUtils.createPaymentUrl({
        amount: payment.amount,
        orderId: payment.transaction_id,
        orderInfo: `Thanh toan task ${taskId}`, // Removed # symbol
        orderType: 'other',
        ipAddr: cleanIp
      });
      
      // Calculate expires at (15 minutes from creation or use a default)
      expiresAt = new Date(Date.now() + vnpayConfig.expireInMinutes * 60 * 1000).toISOString();
      orderInfo = `Thanh toan task ${taskId}`;
    }

    res.json({
      success: true,
      data: {
        payment: {
          id: payment.id,
          taskId: payment.task_id,
          amount: payment.amount,
          platformFee: payment.platform_fee,
          status: payment.status,
          orderCode: payment.transaction_id
        },
        paymentUrl: paymentUrl,
        expiresAt: expiresAt,
        orderInfo: orderInfo,
        task: {
          id: task.id,
          title: task.title
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Client confirms completion so payment is released to worker
 */
const confirmCompletionAndRelease = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const payload = {
      payment_method: req.body?.payment_method || 'app',
      amount: req.body?.amount
    };

    const payment = await paymentService.recordClientPayment(
      taskId,
      req.user.id,
      payload
    );

    res.json({
      success: true,
      message: 'Đã xác nhận bàn giao và chuyển tiền cho worker.',
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  recordTaskPayment,
  getPaymentHistory,
  createTaskPayment,
  getTaskPayment,
  confirmCompletionAndRelease
};

