const db = require('../config/database');
const logger = require('../utils/logger');

class RootNotificationService {
  async create({ adminId, title, content, severity = 'info', link = null }) {
    try {
      const result = await db.run(
        `INSERT INTO root_notifications (admin_id, title, content, severity, link)
         VALUES (?, ?, ?, ?, ?)`,
        [adminId, title, content, severity, link]
      );

      return await this.getById(result.id);
    } catch (error) {
      logger.error('Create root notification error', { error: error.message });
      throw error;
    }
  }

  async list(limit = 20) {
    try {
      return await db.query(
        `SELECT rn.*, u.full_name as admin_name, u.email as admin_email
         FROM root_notifications rn
         LEFT JOIN users u ON rn.admin_id = u.id
         ORDER BY rn.created_at DESC
         LIMIT ?`,
        [limit]
      );
    } catch (error) {
      logger.error('List root notifications error', { error: error.message });
      throw error;
    }
  }

  async getById(id) {
    try {
      return await db.get(
        `SELECT rn.*, u.full_name as admin_name, u.email as admin_email
         FROM root_notifications rn
         LEFT JOIN users u ON rn.admin_id = u.id
         WHERE rn.id = ?`,
        [id]
      );
    } catch (error) {
      logger.error('Get root notification error', { error: error.message });
      throw error;
    }
  }
}

module.exports = new RootNotificationService();

