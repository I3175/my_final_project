const bcrypt = require('bcryptjs');
const db = require('../config/database');
const {
  USER_TYPES,
  TASK_STATUS,
  VALIDATION
} = require('../config/constants');
const skillService = require('./skillService');
const notificationService = require('./notificationService');

class ProfileService {
  async getUserProfile(userId) {
    const user = await db.get(
      `SELECT 
        id,
        email,
        type,
        full_name,
        phone,
        avatar,
        bio,
        address,
        rating,
        total_reviews,
        balance,
        is_verified,
        is_active,
        created_at,
        updated_at
      FROM users
      WHERE id = ?`,
      [userId]
    );

    if (!user) {
      throw new Error('User not found');
    }

    if (user.type === USER_TYPES.WORKER) {
      const stats = await db.get(
        `SELECT
            COUNT(CASE WHEN t.status = ? THEN 1 END) AS completed_tasks,
            COUNT(CASE WHEN t.status IN (?, ?) THEN 1 END) AS active_tasks,
            COALESCE(SUM(CASE WHEN t.status = ? THEN ta.agreed_price ELSE 0 END), 0) AS total_earned
         FROM task_assignments ta
         LEFT JOIN tasks t ON ta.task_id = t.id
         WHERE ta.worker_id = ?`,
        [
          TASK_STATUS.COMPLETED,
          TASK_STATUS.ACCEPTED,
          TASK_STATUS.IN_PROGRESS,
          TASK_STATUS.COMPLETED,
          userId
        ]
      );

      const skills = await skillService.getWorkerSkills(userId);

      user.stats = {
        completed_tasks: stats?.completed_tasks || 0,
        active_tasks: stats?.active_tasks || 0,
        total_earned: stats?.total_earned || 0
      };
      user.skills = skills;
    }

    return user;
  }

  async updateUserProfile(userId, updates = {}) {
    const allowedFields = ['full_name', 'phone', 'bio', 'address', 'avatar'];
    const fields = [];
    const values = [];

    Object.entries(updates).forEach(([key, value]) => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        values.push(value);
      }
    });

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(userId);

    await db.run(
      `UPDATE users
       SET ${fields.join(', ')},
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      values
    );

    return this.getUserProfile(userId);
  }

  async changePassword(userId, currentPassword, newPassword) {
    if (!newPassword || newPassword.length < VALIDATION.PASSWORD_MIN_LENGTH) {
      throw new Error(
        `New password must be at least ${VALIDATION.PASSWORD_MIN_LENGTH} characters`
      );
    }

    const user = await db.get(
      'SELECT password FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      throw new Error('User not found');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword || '',
      user.password
    );

    if (!isCurrentPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.run(
      `UPDATE users
       SET password = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [hashedPassword, userId]
    );

    // Send notification
    await notificationService.notifyPasswordUpdated(userId);

    return { message: 'Password updated successfully' };
  }

  async getSkillCatalog(options = {}) {
    return skillService.getCatalog(options);
  }

  async getWorkerSkills(workerId) {
    return skillService.getWorkerSkills(workerId);
  }

  async updateWorkerSkills(workerId, skillIds = []) {
    return skillService.updateWorkerSkills(workerId, skillIds);
  }
}

module.exports = new ProfileService();

