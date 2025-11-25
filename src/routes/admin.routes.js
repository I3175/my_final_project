const express = require('express');
const router = express.Router();

const statsController = require('../controllers/admin/statsController');
const userController = require('../controllers/admin/userController');
const taskController = require('../controllers/admin/taskController');
const categoryController = require('../controllers/admin/categoryController');
const paymentController = require('../controllers/admin/paymentController');
const reviewController = require('../controllers/admin/reviewController');
const notificationController = require('../controllers/admin/notificationController');
const { authenticate } = require('../middleware/auth');
const { isAdmin } = require('../middleware/roleCheck');

// Apply middleware to all routes
router.use(authenticate);
router.use(isAdmin);

// Statistics
router.get('/stats', statsController.getOverviewStats);
router.get('/stats/payments', statsController.getPaymentStats);

// User management
router.get('/users', userController.getUsers);
router.get('/users/online', userController.getOnlineUsers); // Must be before /users/:id
router.get('/users/:id', userController.getUserById);
router.put('/users/:id', userController.updateUser);
router.delete('/users/:id', userController.deleteUser);

// Task management
router.get('/tasks', taskController.getTasks);
router.get('/tasks/:id', taskController.getTaskById);
router.put('/tasks/:id/status', taskController.updateTaskStatus);
router.delete('/tasks/:id', taskController.deleteTask);

// Category management
router.get('/categories', categoryController.getCategories);
router.post('/categories', categoryController.createCategory);
router.put('/categories/:id', categoryController.updateCategory);
router.delete('/categories/:id', categoryController.deleteCategory);

// Payments & transactions
router.get('/payments', paymentController.getPayments);
router.get('/payments/summary', paymentController.getPaymentSummary);
router.get('/payments/:id', paymentController.getPaymentById);
router.put('/payments/:id/status', paymentController.updatePaymentStatus);
router.get('/transactions', paymentController.getTransactions);

// Reviews management
router.get('/reviews', reviewController.getReviews);
router.get('/reviews/:id', reviewController.getReviewById);
router.put('/reviews/:id/moderate', reviewController.moderateReview);
router.delete('/reviews/:id', reviewController.deleteReview);

// Root notifications
router.get('/notifications/root', notificationController.getRootNotifications);
router.post('/notifications/root', notificationController.broadcastRootNotification);

module.exports = router;