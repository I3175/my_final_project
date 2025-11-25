// src/controllers/chatController.js
const Message = require('../models/Message');
const notificationService = require('../services/notificationService');
exports.createOrGetConversation = async (req, res) => {
  try {
    const { recipient_id, task_id } = req.body;
    const userId = req.user.id;

    if (!recipient_id) {
      return res.status(400).json({ success: false, message: 'recipient_id is required' });
    }

    const conversation = await Message.getOrCreateConversation(
      userId,
      parseInt(recipient_id),
      task_id ? parseInt(task_id) : null
    );

    return res.json({
      success: true,
      data: { conversation }
    });
  } catch (error) {
    console.error('Create conversation error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
/**
 * @swagger
 * /api/chat/conversations:
 *   get:
 *     summary: Get all conversations for current user
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of conversations
 */
exports.getConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    const conversations = await Message.getConversationsList(userId); // ← Đúng rồi!

    // Thêm online status nếu cần (tùy bạn)
    const chatService = req.app.get('chatService');
    conversations.forEach(c => c.isOnline = chatService.isUserOnline(c.other_user_id));

    res.json({ success: true, data: conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @swagger
 * /api/chat/messages/{otherUserId}:
 *   get:
 *     summary: Get conversation with another user
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: otherUserId
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: taskId
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Conversation messages
 */
exports.getMessages = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { otherUserId } = req.params;
    const { taskId } = req.query;
    
    const chatService = req.app.get('chatService');
    const messages = await chatService.loadConversation(
      userId, 
      parseInt(otherUserId), 
      taskId ? parseInt(taskId) : null
    );
    
    res.json({
      success: true,
      data: messages
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/chat/messages:
 *   post:
 *     summary: Send a new message
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - receiver_id
 *               - content
 *             properties:
 *               receiver_id:
 *                 type: integer
 *               content:
 *                 type: string
 *               task_id:
 *                 type: integer
 *               attachment:
 *                 type: string
 *     responses:
 *       201:
 *         description: Message sent successfully
 */
exports.sendMessage = async (req, res) => {
  try {
    const userId = req.user.id;
    const { receiver_id, content, task_id, attachment } = req.body;

    if (!content?.trim()) {
      return res.status(400).json({ success: false, message: 'Content required' });
    }

    const receiverId = parseInt(receiver_id, 10);
    const payload = {
      sender_id: userId,
      receiver_id: receiverId,
      content,
      task_id: task_id ? parseInt(task_id, 10) : null,
      attachment: attachment || null
    };

    const chatService = req.app.get('chatService');
    let message;

    if (chatService?.sendMessage) {
      message = await chatService.sendMessage(payload);
    } else {
      // Fallback – still persist the message and create notification
      message = await Message.create(payload);
      try {
        await notificationService.notifyNewMessage(
          message.receiver_id,
          message.sender_name || 'Người dùng'
        );
      } catch (notifyError) {
        console.error('Failed to queue notification for message', notifyError);
      }
    }

    res.status(201).json({ success: true, data: message });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Send failed' });
  }
};

/**
 * @swagger
 * /api/chat/messages/{messageId}:
 *   delete:
 *     summary: Delete a message
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Message deleted successfully
 */
exports.deleteMessage = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { messageId } = req.params;
    
    const chatService = req.app.get('chatService');
    await chatService.deleteMessage(parseInt(messageId), userId);
    
    res.json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/chat/mark-read/{senderId}:
 *   put:
 *     summary: Mark messages as read
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: senderId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Messages marked as read
 */
exports.markAsRead = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { senderId } = req.params;
    
    const chatService = req.app.get('chatService');
    await chatService.markAsRead(parseInt(senderId), userId);
    
    res.json({
      success: true,
      message: 'Messages marked as read'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/chat/unread-count:
 *   get:
 *     summary: Get unread messages count
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread messages count
 */
exports.getUnreadCount = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const count = await Message.getUnreadCount(userId);
    
    res.json({
      success: true,
      data: { count }
    });
  } catch (error) {
    next(error);
  }
};