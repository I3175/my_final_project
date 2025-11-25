const express = require('express');
const router = express.Router();
const swagger = require('../config/swagger');

// Import route modules
const authRoutes = require('./auth.routes');
const clientRoutes = require('./client.routes');
const workerRoutes = require('./worker.routes');
const adminRoutes = require('./admin.routes');
const chatRoutes = require('./chat.routes');
const paymentRoutes = require('./payment.routes');
const serviceController = require('../controllers/serviceController');

// Swagger documentation
router.use('/api-docs', swagger.serve, swagger.setup);

// Public service routes (no auth required)
router.get('/services', serviceController.getAllServices);
router.get('/services/active', serviceController.getActiveServices);
router.get('/services/:id', serviceController.getServiceById);

// Mount routes
router.use('/auth', authRoutes);
router.use('/client', clientRoutes);
router.use('/worker', workerRoutes);
router.use('/admin', adminRoutes);
router.use('/chat', chatRoutes);
router.use('/payments', paymentRoutes);

// API info endpoint
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'TaskMaster API',
    version: '1.0.0',
    documentation: '/api/api-docs',
    endpoints: {
      auth: '/api/auth',
      client: '/api/client',
      worker: '/api/worker',
      admin: '/api/admin',
      chat: '/api/chat',
      payments: '/api/payments'
    }
  });
});

module.exports = router;