const express = require('express');
const router = express.Router();

const taskController = require('../controllers/client/taskController');
const workerSearchController = require('../controllers/client/workerSearchController');
const paymentController = require('../controllers/client/paymentController');
const profileController = require('../controllers/client/profileController');
const reviewController = require('../controllers/client/reviewController');
const notificationController = require('../controllers/admin/notificationController');
const clientNotificationController = require('../controllers/client/notificationController');
const skillController = require('../controllers/skillController');
const { authenticate } = require('../middleware/auth');
const { isClient } = require('../middleware/roleCheck');

// Apply middleware to all routes
router.use(authenticate);
router.use(isClient);

// Task routes
router.get('/tasks/stats', taskController.getTaskStats);
router.get('/tasks', taskController.getMyTasks);
router.post('/tasks', taskController.createTask);
router.get('/tasks/:id', taskController.getTaskById);
router.put('/tasks/:id', taskController.updateTask);
router.delete('/tasks/:id', taskController.deleteTask);

// Application routes
router.get('/tasks/:id/applications', taskController.getTaskApplications);
router.post('/tasks/:taskId/applications/:appId/accept', taskController.acceptApplication);
router.post('/tasks/:taskId/applications/:appId/reject', taskController.rejectApplication);
// Alternative route for frontend compatibility
router.post('/applications/:appId/accept', taskController.acceptApplication);
router.post('/applications/:appId/reject', taskController.rejectApplication);

// Worker search routes (available to clients)
router.get('/workers/search', workerSearchController.searchWorkers);
router.get('/workers/:id', workerSearchController.getWorkerProfile);
router.get('/skills/catalog', skillController.getCatalog);

// Payments (client confirms offline payment)
router.get('/payments', paymentController.getPaymentHistory);
router.post('/tasks/:taskId/payments', paymentController.recordTaskPayment);
router.post('/tasks/:taskId/payments/create', paymentController.createTaskPayment);
router.get('/tasks/:taskId/payment', paymentController.getTaskPayment);
router.post('/tasks/:taskId/confirm-completion', paymentController.confirmCompletionAndRelease);

// Profile
router.get('/profile', profileController.getProfile);
router.put('/profile', profileController.updateProfile);
router.put('/profile/password', profileController.changePassword);

// Reviews
router.get('/reviews', reviewController.getReviews);
router.get('/reviews/given', reviewController.getGivenReviews);
router.get('/reviews/eligible', reviewController.getEligibleTargets);
router.post('/reviews', reviewController.createReview);
router.put('/reviews/:id', reviewController.updateReview);
router.delete('/reviews/:id', reviewController.deleteReview);

// Root notifications (public for clients)
router.get('/notifications/root', notificationController.getRootNotifications);

// User notifications
router.get('/notifications', clientNotificationController.getNotifications);
router.get('/notifications/unread-count', clientNotificationController.getUnreadCount);
router.post('/notifications/:id/read', clientNotificationController.markAsRead);
router.post('/notifications/read-all', clientNotificationController.markAllAsRead);

module.exports = router;