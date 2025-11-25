const notificationService = require('../../services/notificationService');

const normalizeLimit = (value) => {
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) return 20;
  return Math.min(parsed, 100);
};

const mapNotification = (record) => ({
  id: record.id,
  type: record.type,
  title: record.title,
  content: record.content,
  link: record.link,
  is_read: record.is_read === 1,
  created_at: record.created_at
});

const getNotifications = async (req, res, next) => {
  try {
    const limit = normalizeLimit(req.query.limit);
    const notifications = await notificationService.getUserNotifications(req.user.id, limit);
    const unreadCount = await notificationService.getUnreadCount(req.user.id);

    res.json({
      success: true,
      data: {
        notifications: notifications.map(mapNotification),
        unread_count: unreadCount
      }
    });
  } catch (error) {
    next(error);
  }
};

const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    await notificationService.markNotificationAsRead(id, req.user.id);

    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    next(error);
  }
};

const markAllAsRead = async (req, res, next) => {
  try {
    await notificationService.markAllAsRead(req.user.id);

    res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    next(error);
  }
};

const getUnreadCount = async (req, res, next) => {
  try {
    const count = await notificationService.getUnreadCount(req.user.id);
    res.json({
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

