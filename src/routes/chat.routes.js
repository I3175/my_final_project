// src/routes/chat.routes.js
const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { authenticate } = require('../middleware/auth');

// All chat routes require authentication
router.use(authenticate);

router.post('/conversations', chatController.createOrGetConversation);

// Get all conversations
router.get('/conversations', chatController.getConversations);

// Get messages with specific user
// router.get('/messages/:otherUserId', chatController.getMessages);

// Send message
router.post('/messages', chatController.sendMessage);

// Delete message
router.delete('/messages/:messageId', chatController.deleteMessage);

// Mark messages as read
router.put('/mark-read/:senderId', chatController.markAsRead);

// Get unread count
router.get('/unread-count', chatController.getUnreadCount);

module.exports = router;