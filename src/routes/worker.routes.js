const express = require('express');
const router = express.Router();

const taskController = require('../controllers/worker/taskController');
const earningsController = require('../controllers/worker/earningsController');
const profileController = require('../controllers/worker/profileController');
const reviewController = require('../controllers/worker/reviewController');
const notificationController = require('../controllers/admin/notificationController');
const workerNotificationController = require('../controllers/worker/notificationController');
const skillController = require('../controllers/skillController');
const { authenticate } = require('../middleware/auth');
const { isWorker } = require('../middleware/roleCheck');

// Apply middleware to all routes
router.use(authenticate);
router.use(isWorker);

// Task browsing routes
router.get('/tasks', taskController.getAvailableTasks);
router.get('/tasks/my', taskController.getMyTasks);
router.get('/tasks/history', taskController.getTaskHistory);
router.get('/tasks/:id', taskController.getTaskById);
router.post('/tasks/:id/apply', taskController.applyToTask);
router.post('/tasks/:id/accept', taskController.acceptTaskDirectly);
router.put('/tasks/:id/update', taskController.updateTask);
router.post('/tasks/:id/confirm-completion', taskController.confirmCompletion);

// Wallet & earnings
router.get('/wallet/summary', earningsController.getWalletSummary);
router.get('/wallet/transactions', earningsController.getWalletTransactions);
router.post('/wallet/deposit', earningsController.createDeposit);
router.get('/wallet/deposit/:orderCode', earningsController.getDepositStatus);
router.post('/wallet/maintenance-fee', earningsController.payMaintenanceFee);
router.get('/payments', earningsController.getPaymentHistory);

// Profile
router.get('/profile', profileController.getProfile);
router.put('/profile', profileController.updateProfile);
router.put('/profile/password', profileController.changePassword);
router.get('/profile/skills', profileController.getSkills);
router.put('/profile/skills', profileController.updateSkills);
router.get('/profile/skills/catalog', skillController.getCatalog);
router.get('/skills/catalog', skillController.getCatalog);

// Application management routes
router.get('/applications/stats', taskController.getApplicationStats);
router.get('/applications', taskController.getMyApplications);
router.get('/applications/:id', taskController.getApplicationById);
router.post('/applications/:id/withdraw', taskController.withdrawApplication);

// Reviews
router.get('/reviews', reviewController.getReviews);
router.get('/reviews/given', reviewController.getGivenReviews);
router.get('/reviews/eligible', reviewController.getEligibleTargets);
router.post('/reviews', reviewController.createReview);
router.put('/reviews/:id', reviewController.updateReview);
router.delete('/reviews/:id', reviewController.deleteReview);

// User notifications
router.get('/notifications', workerNotificationController.getNotifications);
router.get('/notifications/unread-count', workerNotificationController.getUnreadCount);
router.post('/notifications/:id/read', workerNotificationController.markAsRead);
router.post('/notifications/read-all', workerNotificationController.markAllAsRead);

// Root notifications (public for workers)
router.get('/notifications/root', notificationController.getRootNotifications);

module.exports = router;