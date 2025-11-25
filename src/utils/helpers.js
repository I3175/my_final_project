module.exports = {
  formatCurrency(amount) {
    return Number(amount || 0).toLocaleString('vi-VN') + 'đ';
  },

  formatDate(date) {
    return new Date(date).toLocaleDateString();
  },

  calculatePlatformFee(amount) {
    const feePercent = parseFloat(process.env.PLATFORM_FEE_PERCENT || 10);
    return (amount * feePercent) / 100;
  },

  generateRandomString(length = 10) {
    return Math.random().toString(36).substring(2, length + 2);
  }
};