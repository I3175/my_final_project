// Hardcoded VNPay config for easy debugging
const getBaseUrl = () => {
  // Try to get zrok public URL first
  try {
    const zrokService = require('../services/zrokService');
    const zrokUrl = zrokService.getPublicUrl();
    if (zrokUrl) {
      return zrokUrl;
    }
  } catch (error) {
    // Zrok service not available, continue with other options
  }
  
  // Fallback to environment variable or localhost
  return process.env.APP_URL || process.env.BACKEND_URL || 'http://localhost:3000';
};

const getReturnUrl = () => {
  const baseUrl = getBaseUrl();
  return new URL('/api/payments/vnpay/return', baseUrl).toString();
};

const getIpnUrl = () => {
  const baseUrl = getBaseUrl();
  return new URL('/api/payments/vnpay/ipn', baseUrl).toString();
};

// Hardcoded VNPay credentials (sandbox)
const tmnCode = 'WSPZNXRN';
const hashSecret = '954VZHSV8A6XBXSPT6TYSJ3D9CJAKNON';

const config = {
  tmnCode,
  hashSecret,
  paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  orderPrefix: 'TMNAP',
  expireInMinutes: 15,
  get returnUrl() {
    return getReturnUrl();
  },
  get ipnUrl() {
    return getIpnUrl();
  },
  get baseUrl() {
    return getBaseUrl();
  },
  enabled: () => true // Always enabled with hardcoded config
};

module.exports = config;

