const paymentService = require('../services/paymentService');
const logger = require('../utils/logger');

/**
 * Handle VNPay return URL (redirect after payment)
 */
const handleVnpayReturn = async (req, res) => {
  try {
    // Log raw query string and parsed query for debugging
    const rawQuery = req.rawQueryString || req.url.split('?')[1] || '';
    
    // Log all parameters for debugging
    logger.info('VNPay Return received', {
      rawQuery: rawQuery.substring(0, 1000), // Log first 1000 chars
      parsedQuery: req.query,
      queryKeys: Object.keys(req.query).sort(),
      hasSecureHash: !!req.query.vnp_SecureHash,
      secureHashValue: req.query.vnp_SecureHash ? req.query.vnp_SecureHash.substring(0, 20) + '...' : 'MISSING',
      ip: req.ip || req.connection.remoteAddress,
      headers: {
        'user-agent': req.headers['user-agent'],
        'referer': req.headers['referer']
      }
    });

    const result = await paymentService.handleVnpayReturn(req.query, req.rawQueryString);

    // Redirect to frontend with result
    const frontendUrl = process.env.FRONTEND_URL || process.env.APP_URL || 'http://localhost:3000';
    let redirectUrl;
    
    if (result.type === 'task_payment') {
      if (result.status === 'completed') {
        // Redirect to payment page with success message
        redirectUrl = `${frontendUrl}/client/payments/checkout?taskId=${result.taskId}&status=completed&message=${encodeURIComponent('Thanh toán thành công! Task đã được đăng lên.')}`;
      } else {
        // Redirect to payment page with error message
        redirectUrl = `${frontendUrl}/client/payments/checkout?taskId=${result.taskId}&status=failed&message=${encodeURIComponent(result.message || 'Thanh toán thất bại')}`;
      }
    } else {
      redirectUrl = `${frontendUrl}/worker/earnings?depositId=${result.depositId}&status=${result.status}`;
    }

    logger.info('VNPay Return success, redirecting', {
      redirectUrl,
      result
    });

    res.redirect(redirectUrl);
  } catch (error) {
    logger.error('VNPay Return error', {
      error: error.message,
      stack: error.stack,
      query: req.query,
      queryKeys: Object.keys(req.query || {}).sort(),
      rawQuery: req.rawQueryString || req.url.split('?')[1] || '',
      rawUrl: req.url
    });

    const frontendUrl = process.env.FRONTEND_URL || process.env.APP_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}?payment_error=${encodeURIComponent(error.message)}`);
  }
};

/**
 * Handle VNPay IPN (Instant Payment Notification)
 */
const handleVnpayIpn = async (req, res) => {
  try {
    // VNPay IPN can come as GET (query) or POST (body)
    const params = req.query && Object.keys(req.query).length > 0 ? req.query : req.body;
    
    logger.info('VNPay IPN received', {
      method: req.method,
      query: req.query,
      body: req.body,
      params: params,
      paramsKeys: Object.keys(params || {}).sort(),
      ip: req.ip || req.connection.remoteAddress,
      headers: {
        'content-type': req.headers['content-type'],
        'user-agent': req.headers['user-agent']
      }
    });

    const result = await paymentService.handleVnpayIpn(params);

    // VNPay expects response code
    res.status(200).json({
      RspCode: '00',
      Message: 'Success'
    });
  } catch (error) {
    logger.error('VNPay IPN error', {
      error: error.message,
      stack: error.stack,
      query: req.query,
      body: req.body,
      params: req.query || req.body
    });

    res.status(200).json({
      RspCode: '99',
      Message: error.message
    });
  }
};

module.exports = {
  handleVnpayReturn,
  handleVnpayIpn
};

