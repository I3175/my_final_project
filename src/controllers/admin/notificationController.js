const rootNotificationService = require('../../services/rootNotificationService');
const {
  ROOT_NOTIFICATION_ROOM,
  ROOT_NOTIFICATION_SEVERITIES
} = require('../../config/constants');

const normalizeSeverity = (severity = 'info') => {
  if (!severity) return 'info';
  return ROOT_NOTIFICATION_SEVERITIES.includes(severity.toLowerCase())
    ? severity.toLowerCase()
    : 'info';
};

exports.broadcastRootNotification = async (req, res) => {
  try {
    const { title, message, link = null, severity = 'info' } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Title and message are required'
      });
    }

    const payload = await rootNotificationService.create({
      adminId: req.user.id,
      title: title.trim(),
      content: message.trim(),
      severity: normalizeSeverity(severity),
      link: link?.trim() || null
    });

    const responseData = {
      id: payload.id,
      title: payload.title,
      message: payload.content,
      severity: payload.severity,
      link: payload.link,
      createdAt: payload.created_at,
      admin: {
        id: payload.admin_id,
        name: payload.admin_name || payload.admin_email || 'Admin'
      }
    };

    if (req.io) {
      req.io.to(ROOT_NOTIFICATION_ROOM).emit('root_notification', responseData);
    }

    return res.json({
      success: true,
      data: responseData
    });
  } catch (error) {
    console.error('Broadcast root notification failed', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to broadcast notification'
    });
  }
};

exports.getRootNotifications = async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 20, 1),
      100
    );

    const items = await rootNotificationService.list(limit);

    return res.json({
      success: true,
      data: items.map((item) => ({
        id: item.id,
        title: item.title,
        message: item.content,
        severity: item.severity,
        link: item.link,
        createdAt: item.created_at,
        admin: {
          id: item.admin_id,
          name: item.admin_name || item.admin_email || 'Admin'
        }
      }))
    });
  } catch (error) {
    console.error('Get root notifications failed', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load notifications'
    });
  }
};

