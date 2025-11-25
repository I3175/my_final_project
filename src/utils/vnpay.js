const crypto = require('crypto');
const querystring = require('querystring');
const qs = require('qs');
const moment = require('moment');
const vnpayConfig = require('../config/vnpay');
const logger = require('./logger');

/**
 * Sort object keys and encode values for VNPay (matching reference implementation)
 * This matches the sortObject function from vnpay_nodejs/routes/order.js exactly
 */
const sortObject = (obj) => {
  const sorted = {};
  const str = [];
  let key;
  
  // Collect all keys (encoded)
  for (key in obj) {
    if (obj.hasOwnProperty(key)) {
      str.push(encodeURIComponent(key));
    }
  }
  
  // Sort keys
  str.sort();
  
  // Build sorted object with encoded keys and values
  // Note: The reference code uses obj[str[key]] which assumes keys might be encoded
  // We decode the key to access the original object, then encode the value
  for (key = 0; key < str.length; key++) {
    const decodedKey = decodeURIComponent(str[key]);
    const value = obj[decodedKey];
    // Only include non-null, non-undefined, non-empty values
    if (value !== null && value !== undefined && value !== '') {
      // Encode value and replace %20 with + (matching reference exactly)
      sorted[str[key]] = encodeURIComponent(String(value)).replace(/%20/g, '+');
    }
  }
  
  return sorted;
};

/**
 * Format date to VNPay format: YYYYMMDDHHmmss
 * VNPay requires Vietnam timezone (UTC+7)
 * Using moment like the reference implementation
 */
const formatVNPayDate = (date) => {
  // Set timezone to Vietnam (UTC+7)
  process.env.TZ = 'Asia/Ho_Chi_Minh';
  return moment(date).format('YYYYMMDDHHmmss');
};

/**
 * Sanitize order info - remove Vietnamese accents and special characters
 * VNPay requires ASCII-only text in vnp_OrderInfo
 */
const sanitizeOrderInfo = (text) => {
  if (!text) return '';
  // Remove Vietnamese accents and special characters
  // Keep only letters, numbers, and spaces
  return String(text)
    .normalize('NFD') // Decompose accented characters
    .replace(/[\u0300-\u036f]/g, '') // Remove accent marks
    .replace(/[^a-zA-Z0-9\s]/g, '') // Remove special chars except spaces
    .replace(/\s+/g, ' ') // Normalize multiple spaces to single space
    .trim()
    .substring(0, 255); // Max 255 characters
};

/**
 * Sanitize order ID - only alphanumeric, dash, underscore
 * VNPay requires vnp_TxnRef to be alphanumeric with dash/underscore only
 */
const sanitizeOrderId = (orderId) => {
  if (!orderId) return '';
  // Keep only alphanumeric, dash, and underscore
  return String(orderId)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .trim();
};

const createPaymentUrl = ({
  amount,
  orderId,
  orderInfo,
  orderType = 'other',
  locale = 'vn',
  currCode = 'VND',
  expireDate = null,
  ipAddr = '127.0.0.1'
}) => {
  // Set timezone to Vietnam (matching reference implementation)
  process.env.TZ = 'Asia/Ho_Chi_Minh';
  const date = new Date();
  const createDate = formatVNPayDate(date);
  
  // Calculate expire date (default: 15 minutes from now)
  let expireDateStr = expireDate;
  if (!expireDateStr) {
    const expire = new Date(date.getTime() + vnpayConfig.expireInMinutes * 60 * 1000);
    expireDateStr = formatVNPayDate(expire);
  }

  // Sanitize inputs
  const sanitizedOrderId = sanitizeOrderId(orderId);
  const sanitizedOrderInfo = sanitizeOrderInfo(orderInfo);

  // Calculate amount in cents (VNPay requires integer)
  const amountInCents = Math.round(Number(amount) * 100);
  
  const params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: String(vnpayConfig.tmnCode),
    vnp_Amount: String(amountInCents), // Must be string for query string
    vnp_CurrCode: String(currCode),
    vnp_TxnRef: String(sanitizedOrderId),
    vnp_OrderInfo: String(sanitizedOrderInfo),
    vnp_OrderType: String(orderType),
    vnp_Locale: String(locale),
    vnp_ReturnUrl: String(vnpayConfig.returnUrl),
    vnp_IpAddr: String(ipAddr),
    vnp_CreateDate: String(createDate),
    vnp_ExpireDate: String(expireDateStr)
  };

  // Sort parameters (matching reference implementation)
  const sortedParams = sortObject(params);
  
  // Build query string using qs library with encode: false (matching reference)
  // This matches: querystring.stringify(vnp_Params, { encode: false })
  const signData = qs.stringify(sortedParams, { encode: false });
  
  // Log parameters for debugging
  logger.debug('VNPay createPaymentUrl', {
    params: params,
    sortedParams: sortedParams,
    signData: signData,
    sanitizedOrderId,
    sanitizedOrderInfo,
    hashSecret: vnpayConfig.hashSecret ? '***' : 'MISSING'
  });
  
  // Create secure hash using Buffer (matching reference implementation)
  // Reference: hmac.update(new Buffer(signData, 'utf-8')).digest("hex")
  const hmac = crypto.createHmac('sha512', vnpayConfig.hashSecret);
  hmac.update(Buffer.from(signData, 'utf-8'));
  const vnp_SecureHash = hmac.digest('hex');
  
  // Add secure hash to params (after calculating hash, before building final URL)
  params.vnp_SecureHash = vnp_SecureHash;
  
  // Build final URL with URL encoding (for browser)
  // Use qs.stringify to properly encode URL for browser (matching reference)
  const finalQueryString = qs.stringify(params, { encode: false });
  const finalUrl = `${vnpayConfig.paymentUrl}?${finalQueryString}`;
  
  logger.debug('VNPay payment URL created', {
    queryStringForHash: signData,
    computedHash: vnp_SecureHash,
    finalUrl: finalUrl.substring(0, 200) + '...'
  });
  
  return finalUrl;
};

/**
 * Verify VNPay callback/return data
 * @param {Object} params - VNPay return parameters (from Express req.query)
 * @param {string} rawQueryString - Optional raw query string from URL (before Express parsing)
 * @returns {boolean} True if valid
 */
const verifyReturnData = (params, rawQueryString = null) => {
  const secureHash = params.vnp_SecureHash;
  if (!secureHash) {
    logger.warn('VNPay verifyReturnData: Missing vnp_SecureHash', { 
      params: Object.keys(params).sort(),
      rawQueryString: rawQueryString ? rawQueryString.substring(0, 200) : null
    });
    return false;
  }

  // Remove secure hash from params (matching reference implementation)
  const { vnp_SecureHash, vnp_SecureHashType, ...otherParams } = params;
  
  // VNPay requires all parameters (except vnp_SecureHash and vnp_SecureHashType) to be included in hash calculation
  // Sort parameters (matching reference implementation)
  const sortedParams = sortObject(otherParams);
  
  // Build query string using qs library with encode: false (matching reference)
  const signData = qs.stringify(sortedParams, { encode: false });

  // Create secure hash using Buffer (matching reference implementation)
  // Reference: hmac.update(new Buffer(signData, 'utf-8')).digest("hex")
  const hmac = crypto.createHmac('sha512', vnpayConfig.hashSecret);
  hmac.update(Buffer.from(signData, 'utf-8'));
  const computedHash = hmac.digest('hex');
  
  const isValid = computedHash === secureHash;
  
  // Log detailed info for debugging
  logger.info('VNPay verifyReturnData', {
    receivedParams: Object.keys(params).sort(),
    receivedParamValues: Object.keys(params).sort().reduce((acc, key) => {
      const val = params[key];
      acc[key] = typeof val === 'string' ? val.substring(0, 50) : val;
      return acc;
    }, {}),
    sortedParams: Object.keys(sortedParams).sort(),
    sortedParamValues: Object.keys(sortedParams).sort().reduce((acc, key) => {
      const val = sortedParams[key];
      acc[key] = typeof val === 'string' ? val.substring(0, 50) : val;
      return acc;
    }, {}),
    signData: signData,
    signDataLength: signData.length,
    computedHash: computedHash,
    receivedHash: secureHash,
    hashSecret: vnpayConfig.hashSecret ? '***' : 'MISSING',
    hashSecretLength: vnpayConfig.hashSecret ? vnpayConfig.hashSecret.length : 0,
    match: isValid,
    rawQueryString: rawQueryString ? rawQueryString.substring(0, 500) : null
  });
  
  if (!isValid) {
    logger.error('VNPay signature verification failed', {
      signData,
      signDataLength: signData.length,
      computedHash,
      receivedHash: secureHash,
      hashLength: secureHash.length,
      params: sortedParams,
      rawQueryString: rawQueryString ? rawQueryString.substring(0, 500) : null,
      // Show character-by-character comparison of first 20 chars
      computedHashStart: computedHash.substring(0, 20),
      receivedHashStart: secureHash.substring(0, 20)
    });
  }
  
  return isValid;
};

/**
 * Extract order ID from VNPay response
 * @param {Object} params - VNPay return parameters
 * @returns {string|null} Order ID
 */
const extractOrderId = (params) => {
  return params.vnp_TxnRef || params.orderId || null;
};

/**
 * Extract transaction reference from VNPay response
 * @param {Object} params - VNPay return parameters
 * @returns {string|null} Transaction reference
 */
const extractTransactionRef = (params) => {
  return params.vnp_TransactionNo || params.vnp_TransactionRef || null;
};

/**
 * Check if payment is successful
 * @param {Object} params - VNPay return parameters
 * @returns {boolean} True if successful
 */
const isPaymentSuccess = (params) => {
  const responseCode = params.vnp_ResponseCode || params.vnp_TransactionStatus;
  // Response code '00' means success
  return responseCode === '00' || responseCode === '0';
};

/**
 * Get payment amount from VNPay response (convert from cents to VND)
 * @param {Object} params - VNPay return parameters
 * @returns {number} Amount in VND
 */
const getPaymentAmount = (params) => {
  const amount = parseInt(params.vnp_Amount || '0', 10);
  return Math.round(amount / 100); // Convert from cents to VND
};

/**
 * Parse VNPay date format (YYYYMMDDHHmmss) to ISO string
 * VNPay returns dates in Vietnam timezone (UTC+7)
 * @param {string} vnpDate - VNPay date string (YYYYMMDDHHmmss)
 * @returns {string|null} ISO date string or null if invalid
 */
const parseVNPayDate = (vnpDate) => {
  if (!vnpDate || vnpDate.length !== 14) return null;
  
  try {
    let year = parseInt(vnpDate.substring(0, 4), 10);
    const month = parseInt(vnpDate.substring(4, 6), 10) - 1; // Month is 0-indexed
    const day = parseInt(vnpDate.substring(6, 8), 10);
    const hours = parseInt(vnpDate.substring(8, 10), 10);
    const minutes = parseInt(vnpDate.substring(10, 12), 10);
    const seconds = parseInt(vnpDate.substring(12, 14), 10);
    
    // Validate and fix year if VNPay returns wrong year (e.g., 2025 when it should be 2024)
    // This can happen with VNPay sandbox
    const currentYear = new Date().getFullYear();
    if (year > currentYear + 1) {
      // If year is more than 1 year in the future, likely a bug - use current year
      logger.warn('VNPay returned future year, correcting', { 
        vnpDate, 
        returnedYear: year, 
        correctedYear: currentYear 
      });
      year = currentYear;
    } else if (year < currentYear - 1) {
      // If year is more than 1 year in the past, likely a bug - use current year
      logger.warn('VNPay returned past year, correcting', { 
        vnpDate, 
        returnedYear: year, 
        correctedYear: currentYear 
      });
      year = currentYear;
    }
    
    // Validate month and day
    if (month < 0 || month > 11 || day < 1 || day > 31) {
      logger.warn('Invalid month or day in VNPay date', { vnpDate, month: month + 1, day });
      return null;
    }
    
    // VNPay dates are in Vietnam timezone (UTC+7)
    // Create date in UTC, then subtract 7 hours to get correct UTC time
    const date = new Date(Date.UTC(year, month, day, hours, minutes, seconds));
    // Subtract 7 hours (7 * 60 * 60 * 1000 milliseconds)
    date.setTime(date.getTime() - (7 * 60 * 60 * 1000));
    
    return date.toISOString();
  } catch (error) {
    logger.warn('Failed to parse VNPay date', { vnpDate, error: error.message });
    return null;
  }
};

module.exports = {
  createPaymentUrl,
  verifyReturnData,
  extractOrderId,
  extractTransactionRef,
  isPaymentSuccess,
  getPaymentAmount,
  parseVNPayDate
};

