// src/services/chatService.js
const Message = require('../models/Message');
const notificationService = require('./notificationService');
const { NOTIFICATION_TYPES } = require('../config/constants');

class ChatService {
  constructor(io) {
    this.io = io;
    this.onlineUsers = new Map(); 
    this.typingUsers = new Map(); 
  }

  // User connection management
  userConnected(userId, socketId) {
    this.onlineUsers.set(userId.toString(), socketId);
    this.broadcastOnlineStatus(userId, true);
  }

  userDisconnected(userId) {
    this.onlineUsers.delete(userId.toString());
    this.broadcastOnlineStatus(userId, false);
  }

  isUserOnline(userId) {
    return this.onlineUsers.has(userId.toString());
  }

  getSocketId(userId) {
    return this.onlineUsers.get(userId.toString());
  }

  // Broadcast online status
  broadcastOnlineStatus(userId, isOnline) {
    this.io.emit('user_status', {
      userId,
      isOnline,
      timestamp: new Date()
    });
    // console.log("UTC time:", new Date().toISOString());
  }

  // Send message
  async sendMessage(messageData) {
    try {
      // Save message to database
      const message = await Message.create(messageData);
      const senderName = message.sender_name || 'Someone';
      let notificationPayload = null;

      try {
        const notificationId = await notificationService.notifyNewMessage(
          message.receiver_id,
          senderName
        );

        notificationPayload = {
          id: notificationId,
          type: NOTIFICATION_TYPES.NEW_MESSAGE,
          title: 'New Message',
          message: `${senderName} sent you a message`,
          content: `${senderName} sent you a message`,
          link: '/messages',
          created_at: new Date().toISOString(),
          meta: {
            senderId: message.sender_id,
            conversationId: message.conversation_id,
            taskId: message.task_id
          }
        };
      } catch (notificationError) {
        console.error('Failed to create notification for new message', notificationError);
      }

      // Emit to sender
      const senderSocketId = this.getSocketId(messageData.sender_id);
      if (senderSocketId) {
        this.io.to(senderSocketId).emit('message_sent', {
          success: true,
          message
        });
      }

      // Emit to receiver
      const receiverSocketId = this.getSocketId(messageData.receiver_id);
      if (receiverSocketId) {
        this.io.to(receiverSocketId).emit('new_message', {
          message,
          unreadCount: await Message.getUnreadCount(messageData.receiver_id)
        });
      }

      if (notificationPayload) {
        this.sendNotification(message.receiver_id, notificationPayload);
      }

      return message;
    } catch (error) {
      throw error;
    }
  }

  // Handle typing indicator
  handleTyping(userId, recipientId, isTyping) {
    const conversationKey = this.getConversationKey(userId, recipientId);
    
    if (!this.typingUsers.has(conversationKey)) {
      this.typingUsers.set(conversationKey, new Set());
    }

    const typingSet = this.typingUsers.get(conversationKey);
    
    if (isTyping) {
      typingSet.add(userId);
    } else {
      typingSet.delete(userId);
    }

    // Notify recipient
    const recipientSocketId = this.getSocketId(recipientId);
    if (recipientSocketId) {
      this.io.to(recipientSocketId).emit('user_typing', {
        userId,
        isTyping,
        conversationKey
      });
    }
  }

  // Mark messages as read
  async markAsRead(senderId, receiverId) {
    try {
      await Message.markAsRead(senderId, receiverId);

      // Notify sender that messages were read
      const senderSocketId = this.getSocketId(senderId);
      if (senderSocketId) {
        this.io.to(senderSocketId).emit('messages_read', {
          readBy: receiverId,
          timestamp: new Date()
        });
      }

      // Update receiver's unread count
      const receiverSocketId = this.getSocketId(receiverId);
      if (receiverSocketId) {
        const unreadCount = await Message.getUnreadCount(receiverId);
        this.io.to(receiverSocketId).emit('unread_count_update', {
          unreadCount
        });
      }
    } catch (error) {
      throw error;
    }
  }

  // Load conversation history
  async loadConversation(userId, otherUserId, taskId = null, limit = null, offset = 0) {
    try {
      let messages = await Message.getConversation(userId, otherUserId, taskId);

      // Nếu có limit → chỉ lấy tin gần nhất + pagination
      if (limit !== null) {
        messages = messages.slice(-limit - offset, -offset || undefined);
      }

      // Mark as read (chỉ khi load lần đầu hoặc không offset)
      if (offset === 0) {
        await Message.markAsRead(otherUserId, userId);
      }

      return messages;
    } catch (error) {
      throw error;
    }
  }

  // Get conversations list
  async getConversationsList(userId) {
    try {
      const conversations = await Message.getConversationsList(userId);
      
      // Add online status
      return conversations.map(conv => ({
        ...conv,
        isOnline: this.isUserOnline(conv.other_user_id)
      }));
    } catch (error) {
      throw error;
    }
  }

  // Helper: Generate conversation key
  getConversationKey(userId1, userId2) {
    return [userId1, userId2].sort().join('_');
  }

  // Delete message
  async deleteMessage(messageId, userId) {
    try {
      await Message.delete(messageId, userId);
      
      // Notify both users
      this.io.emit('message_deleted', {
        messageId,
        deletedBy: userId
      });
    } catch (error) {
      throw error;
    }
  }

  // Send notification
  sendNotification(userId, notification) {
    const socketId = this.getSocketId(userId);
    if (socketId) {
      this.io.to(socketId).emit('notification', notification);
    }
  }

  // Get online users list
  getOnlineUsersList() {
    return Array.from(this.onlineUsers.keys());
  }
}

module.exports = ChatService;