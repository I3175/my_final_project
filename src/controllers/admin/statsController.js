const adminService = require('../../services/adminService');

const getOverviewStats = async (req, res, next) => {
  try {
    const stats = await adminService.getOverviewStats();

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

const getPaymentStats = async (req, res, next) => {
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

module.exports = {
  getOverviewStats,
  getPaymentStats
};
