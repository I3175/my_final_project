const notificationService = require('../../services/notificationService');

/**
 * Get user notifications
 */
const getNotifications = async (req, res, next) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 20, 1),
      100
    );

    const notifications = await notificationService.getUserNotifications(
      req.user.id,
      limit
    );

    const unreadCount = await notificationService.getUnreadCount(req.user.id);

    return res.json({
      success: true,
      data: {
        notifications: notifications.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          content: n.content,
          link: n.link,
          is_read: n.is_read === 1,
          created_at: n.created_at
        })),
        unread_count: unreadCount
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mark notification as read
 */
const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    await notificationService.markNotificationAsRead(id, req.user.id);

    return res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mark all notifications as read
 */
const markAllAsRead = async (req, res, next) => {
  try {
    await notificationService.markAllAsRead(req.user.id);

    return res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get unread count
 */
const getUnreadCount = async (req, res, next) => {
  try {
    const count = await notificationService.getUnreadCount(req.user.id);

    return res.json({
      success: true,
      data: { unread_count: count }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  getUnreadCount
};

