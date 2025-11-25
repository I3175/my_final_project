const db = require('../config/database');
const logger = require('../utils/logger');
const { NOTIFICATION_TYPES } = require('../config/constants');

class NotificationService {
  // Tạo notification
  async create(userId, type, title, content, link = null) {
    try {
      const result = await db.run(
        `INSERT INTO notifications (user_id, type, title, content, link)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, type, title, content, link]
      );

      logger.info('Notification created', { notificationId: result.id, userId });

      return result.id;
    } catch (error) {
      logger.error('Create notification error', { error: error.message });
      throw error;
    }
  }

  // Notify về task assignment
  async notifyAssignment(taskId, workerId, clientName) {
    return await this.create(
      workerId,
      NOTIFICATION_TYPES.TASK_ASSIGNED,
      'Task Assigned',
      `${clientName} has assigned you to a new task`,
      `/worker/tasks/${taskId}`
    );
  }

  // Notify client when worker accepts task
  async notifyClientTaskAssigned(taskId, clientId, workerName, taskTitle) {
    return await this.create(
      clientId,
      NOTIFICATION_TYPES.TASK_ASSIGNED,
      'Task đã được nhận',
      `Worker "${workerName}" đã nhận task "${taskTitle}"`,
      `/client/tasks/${taskId}`
    );
  }

  // Notify về application mới
  async notifyNewApplication(taskId, clientId, workerName) {
    return await this.create(
      clientId,
      NOTIFICATION_TYPES.NEW_APPLICATION,
      'New Application',
      `${workerName} has applied to your task`,
      `/client/tasks/${taskId}/applications`
    );
  }

  // Notify về task completion
  async notifyCompletion(taskId, workerId, clientName) {
    return await this.create(
      workerId,
      NOTIFICATION_TYPES.TASK_COMPLETED,
      'Task Completed',
      `${clientName} has marked the task as completed`,
      `/worker/tasks/${taskId}`
    );
  }

  // Notify về payment
  async notifyPayment(workerId, amount) {
    return await this.create(
      workerId,
      NOTIFICATION_TYPES.PAYMENT_RECEIVED,
      'Payment Received',
      `You received $${amount} payment`,
      '/worker/earnings'
    );
  }

  // Notify về message mới
  async notifyNewMessage(receiverId, senderName) {
    return await this.create(
      receiverId,
      NOTIFICATION_TYPES.NEW_MESSAGE,
      'New Message',
      `${senderName} sent you a message`,
      '/messages'
    );
  }

  // Get user's notifications
  async getUserNotifications(userId, limit = 20) {
    try {
      return await db.query(
        `SELECT * FROM notifications 
         WHERE user_id = ? 
         ORDER BY created_at DESC 
         LIMIT ?`,
        [userId, limit]
      );
    } catch (error) {
      logger.error('Get notifications error', { error: error.message });
      throw error;
    }
  }

  // Mark as read
  async markAsRead(notificationId) {
    try {
      await db.run(
        'UPDATE notifications SET is_read = 1 WHERE id = ?',
        [notificationId]
      );
    } catch (error) {
      logger.error('Mark notification read error', { error: error.message });
      throw error;
    }
  }

  // Mark all as read
  async markAllAsRead(userId) {
    try {
      await db.run(
        'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
        [userId]
      );
    } catch (error) {
      logger.error('Mark all read error', { error: error.message });
      throw error;
    }
  }

  // Get unread count
  async getUnreadCount(userId) {
    try {
      const result = await db.get(
        'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
        [userId]
      );
      return result.count;
    } catch (error) {
      logger.error('Get unread count error', { error: error.message });
      throw error;
    }
  }

  // Notify về task posted successfully
  async notifyTaskPosted(clientId, taskId, taskTitle) {
    return await this.create(
      clientId,
      NOTIFICATION_TYPES.TASK_POSTED,
      'Đăng task thành công',
      `Task "${taskTitle}" đã được đăng thành công`,
      `/client/tasks/${taskId}`
    );
  }

  // Notify về password updated
  async notifyPasswordUpdated(userId) {
    return await this.create(
      userId,
      NOTIFICATION_TYPES.PASSWORD_UPDATED,
      'Mật khẩu đã được cập nhật',
      'Mật khẩu của bạn đã được thay đổi thành công',
      null
    );
  }

  // Notify về task status changed
  async notifyTaskStatusChanged(userId, taskId, taskTitle, oldStatus, newStatus) {
    const statusMap = {
      'open': 'Mở',
      'accepted': 'Đã chấp nhận',
      'in_progress': 'Đang thực hiện',
      'completed': 'Hoàn thành',
      'cancelled': 'Đã hủy',
      'disputed': 'Tranh chấp'
    };
    return await this.create(
      userId,
      NOTIFICATION_TYPES.TASK_STATUS_CHANGED,
      'Trạng thái task thay đổi',
      `Task "${taskTitle}" đã chuyển từ "${statusMap[oldStatus] || oldStatus}" sang "${statusMap[newStatus] || newStatus}"`,
      `/client/tasks/${taskId}`
    );
  }

  // Notify về task deleted
  async notifyTaskDeleted(clientId, taskTitle) {
    return await this.create(
      clientId,
      NOTIFICATION_TYPES.TASK_DELETED,
      'Task đã được xóa',
      `Task "${taskTitle}" đã được xóa`,
      null
    );
  }

  // Notify về payment expired
  async notifyPaymentExpired(userId, taskId, taskTitle) {
    return await this.create(
      userId,
      NOTIFICATION_TYPES.PAYMENT_EXPIRED,
      'Thanh toán đã hết hạn',
      `Task "${taskTitle}" đã bị hủy do thanh toán hết hạn`,
      `/client/tasks/${taskId}`
    );
  }

  // Mark single notification as read
  async markNotificationAsRead(notificationId, userId) {
    try {
      // Verify ownership
      const notification = await db.get(
        'SELECT id FROM notifications WHERE id = ? AND user_id = ?',
        [notificationId, userId]
      );
      
      if (!notification) {
        throw new Error('Notification not found or access denied');
      }

      await db.run(
        'UPDATE notifications SET is_read = 1 WHERE id = ?',
        [notificationId]
      );
    } catch (error) {
      logger.error('Mark notification read error', { error: error.message });
      throw error;
    }
  }
}

module.exports = new NotificationService();