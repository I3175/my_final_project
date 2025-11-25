const express = require('express');
const path = require('path');

const router = express.Router();

const sendPublicFile = (res, ...segments) => {
  res.sendFile(path.join(__dirname, '..', '..', 'public', ...segments));
};

// Auth pages
router.get('/', (req, res) => {
  sendPublicFile(res, 'auth', 'login.html');
});

router.get('/register', (req, res) => {
  sendPublicFile(res, 'auth', 'register.html');
});

router.get('/forgot-password', (req, res) => {
  sendPublicFile(res, 'auth', 'forgot-password.html');
});

// Worker SPA shell
router.get(['/worker', '/worker/*'], (req, res) => {
  sendPublicFile(res, 'worker', 'index.html');
});

// Client payment checkout success page
router.get('/client/payments/checkout', (req, res) => {
  const { taskId, status, message } = req.query;

  if (status) {
    const decodedMessage = message
      ? decodeURIComponent(message)
      : status === 'completed'
        ? 'Thanh toán thành công! Task đã được đăng lên.'
        : 'Thanh toán thất bại.';

    const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Kết quả thanh toán</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .container {
      background: white;
      border-radius: 16px;
      padding: 40px;
      max-width: 500px;
      width: 100%;
      text-align: center;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    }
    .icon {
      font-size: 64px;
      margin-bottom: 20px;
    }
    h1 {
      font-size: 24px;
      color: #1a202c;
      margin-bottom: 16px;
    }
    .message {
      font-size: 16px;
      color: #4a5568;
      margin-bottom: 24px;
      line-height: 1.6;
    }
    .status-${status} {
      color: ${status === 'completed' ? '#22c55e' : '#ef4444'};
    }
    .countdown {
      font-size: 14px;
      color: #718096;
      margin-top: 20px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">${status === 'completed' ? '✅' : '❌'}</div>
    <h1 class="status-${status}">${status === 'completed' ? 'Thanh toán thành công!' : 'Thanh toán thất bại'}</h1>
    <p class="message">${decodedMessage}</p>
    <p class="countdown">Trang này sẽ tự động đóng sau <span id="countdown">3</span> giây...</p>
  </div>
  <script>
    let countdown = 3;
    const countdownEl = document.getElementById('countdown');
    const interval = setInterval(() => {
      countdown--;
      if (countdownEl) countdownEl.textContent = countdown;
      if (countdown <= 0) {
        clearInterval(interval);
        if (window.opener) {
          window.close();
        } else {
          window.location.href = '/client';
        }
      }
    }, 1000);
  </script>
</body>
</html>
    `;

    return res.send(html);
  }

  // Fallback to client dashboard shell
  sendPublicFile(res, 'client', 'index.html');
});

module.exports = router;

