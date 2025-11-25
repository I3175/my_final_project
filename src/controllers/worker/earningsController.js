const paymentService = require('../../services/paymentService');

const extractClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || '127.0.0.1';
};

const getWalletSummary = async (req, res, next) => {
  try {
    const data = await paymentService.getWorkerWalletSummary(req.user.id);

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const getWalletTransactions = async (req, res, next) => {
  try {
    const data = await paymentService.getWorkerTransactions(req.user.id, req.query);

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const createDeposit = async (req, res, next) => {
  try {
    const result = await paymentService.createDeposit(req.user.id, req.body, {
      ip: extractClientIp(req)
    });

    res.status(201).json({
      success: true,
      message: 'Khởi tạo phiên nạp tiền thành công',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const getDepositStatus = async (req, res, next) => {
  try {
    const data = await paymentService.getDepositStatus(req.user.id, req.params.orderCode);

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const getPaymentHistory = async (req, res, next) => {
  try {
    const data = await paymentService.getWorkerPayments(req.user.id, req.query);

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Pay maintenance fee
 */
const payMaintenanceFee = async (req, res, next) => {
  try {
    const result = await paymentService.payMaintenanceFee(req.user.id, req.body.amount);

    res.json({
      success: true,
      message: 'Thanh toán phí duy trì tài khoản thành công',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWalletSummary,
  getWalletTransactions,
  createDeposit,
  getDepositStatus,
  getPaymentHistory,
  payMaintenanceFee
};

