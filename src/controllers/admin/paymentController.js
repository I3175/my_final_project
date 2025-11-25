const adminService = require('../../services/adminService');

const getPaymentSummary = async (req, res, next) => {
  try {
    const stats = await adminService.getPaymentStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

const getPayments = async (req, res, next) => {
  try {
    const payments = await adminService.getPayments(req.query);
    res.json({
      success: true,
      data: payments
    });
  } catch (error) {
    next(error);
  }
};

const getPaymentById = async (req, res, next) => {
  try {
    const payment = await adminService.getPaymentById(req.params.id);
    res.json({
      success: true,
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

const updatePaymentStatus = async (req, res, next) => {
  try {
    const payment = await adminService.updatePaymentStatus(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Payment updated successfully',
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

const getTransactions = async (req, res, next) => {
  try {
    const transactions = await adminService.getTransactions(req.query);
    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPaymentSummary,
  getPayments,
  getPaymentById,
  updatePaymentStatus,
  getTransactions
};
