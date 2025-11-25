const express = require('express');
const router = express.Router();
const paymentGatewayController = require('../controllers/paymentGatewayController');

// Middleware to capture raw query string for VNPay verification
const captureRawQuery = (req, res, next) => {
  // Store raw URL for VNPay signature verification
  if (req.method === 'GET' && req.url.includes('vnpay')) {
    const queryIndex = req.url.indexOf('?');
    if (queryIndex !== -1) {
      req.rawQueryString = req.url.substring(queryIndex + 1);
    }
  }
  next();
};

router.use(captureRawQuery);

router.get('/vnpay/return', paymentGatewayController.handleVnpayReturn);
router.post('/vnpay/ipn', paymentGatewayController.handleVnpayIpn);
router.get('/vnpay/ipn', paymentGatewayController.handleVnpayIpn); // VNPay may use GET

module.exports = router;

