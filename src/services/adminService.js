const db = require('../config/database');
const Payment = require('../models/Payment');
const Category = require('../models/Category');

class AdminService {
  /**
   * Get all users with filters
   */
  async getUsers(filters = {}) {
    const { type, is_verified, is_active, page = 1, limit = 20, search } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        id, email, type, full_name, phone, 
        rating, total_reviews, balance, 
        is_verified, is_active, created_at
      FROM users 
      WHERE 1=1
    `;
    const params = [];

    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }

    if (is_verified !== undefined) {
      query += ' AND is_verified = ?';
      params.push(is_verified);
    }

    if (is_active !== undefined) {
      query += ' AND is_active = ?';
      params.push(is_active);
    }

    if (search) {
      query += ' AND (full_name LIKE ? OR email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const users = await db.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
    const countParams = [];

    if (type) {
      countQuery += ' AND type = ?';
      countParams.push(type);
    }

    const { total } = await db.get(countQuery, countParams);

    return {
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get user by ID with details
   */
  async getUserById(userId) {
    const user = await db.get(
      `SELECT * FROM users WHERE id = ?`,
      [userId]
    );

    if (!user) {
      throw new Error('User not found');
    }

    // Get user statistics
    if (user.type === 'client') {
      const stats = await db.get(
        `SELECT 
          COUNT(*) as total_tasks,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
          SUM(budget) as total_spent
        FROM tasks 
        WHERE client_id = ?`,
        [userId]
      );
      user.stats = stats;
    } else if (user.type === 'worker') {
      const stats = await db.get(
        `SELECT 
          COUNT(*) as total_applications,
          SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted_applications
        FROM task_applications 
        WHERE worker_id = ?`,
        [userId]
      );
      user.stats = stats;
    }

    return user;
  }

  /**
   * Update user status
   */
  async updateUserStatus(userId, updates) {
    const { is_verified, is_active } = updates;
    const fields = [];
    const values = [];

    if (is_verified !== undefined) {
      fields.push('is_verified = ?');
      values.push(is_verified);
    }

    if (is_active !== undefined) {
      fields.push('is_active = ?');
      values.push(is_active);
    }

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(userId);

    await db.run(
      `UPDATE users SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values
    );

    return this.getUserById(userId);
  }

  /**
   * Delete user
   */
  async deleteUser(userId) {
    // Check if admin
    const user = await db.get('SELECT type FROM users WHERE id = ?', [userId]);
    
    if (!user) {
      throw new Error('User not found');
    }

    if (user.type === 'admin') {
      throw new Error('Cannot delete admin user');
    }

    await db.run('DELETE FROM users WHERE id = ?', [userId]);

    return { message: 'User deleted successfully' };
  }

  /**
   * Get all tasks with filters
   */
  async getTasks(filters = {}) {
    const { status, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        t.*,
        c.name as category_name,
        u.full_name as client_name,
        u.email as client_email,
        (SELECT COUNT(*) FROM task_applications WHERE task_id = t.id) as applications_count
      FROM tasks t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN users u ON t.client_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ' AND t.status = ?';
      params.push(status);
    }

    query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const tasks = await db.query(query, params);

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM tasks ${status ? 'WHERE status = ?' : ''}`;
    const countParams = status ? [status] : [];
    const { total } = await db.get(countQuery, countParams);

    return {
      tasks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Delete task
   */
  async deleteTask(taskId) {
    const task = await db.get('SELECT id FROM tasks WHERE id = ?', [taskId]);
    
    if (!task) {
      throw new Error('Task not found');
    }

    await db.run('DELETE FROM tasks WHERE id = ?', [taskId]);

    return { message: 'Task deleted successfully' };
  }

  /**
   * Get single task with client + category info
   */
  async getTaskById(taskId) {
    const task = await db.get(
      `
      SELECT 
        t.*,
        c.name as category_name,
        u.full_name as client_name,
        u.email as client_email
      FROM tasks t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN users u ON t.client_id = u.id
      WHERE t.id = ?
      `,
      [taskId]
    );

    if (!task) {
      throw new Error('Task not found');
    }

    const applications = await db.query(
      `
      SELECT 
        ta.id,
        ta.worker_id,
        w.full_name as worker_name,
        w.email as worker_email,
        ta.status,
        ta.cover_letter as proposal,
        ta.estimated_days,
        ta.proposed_price,
        ta.created_at
      FROM task_applications ta
      JOIN users w ON ta.worker_id = w.id
      WHERE ta.task_id = ?
      ORDER BY ta.created_at DESC
      `,
      [taskId]
    );

    // Map database columns to frontend expected names
    task.applications = applications.map(app => ({
      ...app,
      expected_timeline: app.estimated_days ? `${app.estimated_days} day${app.estimated_days > 1 ? 's' : ''}` : null
    }));

    return task;
  }

  /**
   * Update task meta/status
   */
  async updateTask(taskId, payload = {}) {
    const fields = [];
    const values = [];

    Object.entries(payload).forEach(([key, value]) => {
      if (value === undefined) {
        return;
      }
      fields.push(`${key} = ?`);
      values.push(value);
    });

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(taskId);

    const result = await db.run(
      `UPDATE tasks SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values
    );

    if (result.changes === 0) {
      throw new Error('Task not found');
    }

    return this.getTaskById(taskId);
  }

  /**
   * Get overview statistics
   */
  async getOverviewStats() {
    // User stats
    const userStats = await db.get(`
      SELECT 
        COUNT(*) as total_users,
        SUM(CASE WHEN type = 'client' THEN 1 ELSE 0 END) as total_clients,
        SUM(CASE WHEN type = 'worker' THEN 1 ELSE 0 END) as total_workers,
        SUM(CASE WHEN is_verified = 1 THEN 1 ELSE 0 END) as verified_users
      FROM users
      WHERE type != 'admin'
    `);

    // Task stats
    const taskStats = await db.get(`
      SELECT 
        COUNT(*) as total_tasks,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_tasks,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
        SUM(budget) as total_task_value
      FROM tasks
    `);

    // Application stats
    const appStats = await db.get(`
      SELECT 
        COUNT(*) as total_applications,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_applications
      FROM task_applications
    `);

    // Payment stats (mock for now)
    const paymentStats = {
      total_revenue: 0,
      platform_fees: 0
    };

    return {
      users: userStats,
      tasks: taskStats,
      applications: appStats,
      payments: paymentStats
    };
  }

  /**
   * Detailed payment stats for admin dashboard
   */
  async getPaymentStats() {
    const stats = await db.get(
      `
      SELECT
        COUNT(*) as total_payments,
        COALESCE(SUM(amount), 0) as total_amount,
        COALESCE(SUM(platform_fee), 0) as total_platform_fee,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_payments,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_payments,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_payments,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) as released_amount
      FROM payments
      `
    );

    const byMethod = await db.query(
      `
      SELECT payment_method as method, COUNT(*) as count, COALESCE(SUM(amount), 0) as total
      FROM payments
      GROUP BY payment_method
      ORDER BY count DESC
      `
    );

    const recent = await db.query(
      `
      SELECT 
        p.id,
        p.amount,
        p.status,
        p.payment_method,
        p.created_at,
        t.title as task_title
      FROM payments p
      LEFT JOIN tasks t ON p.task_id = t.id
      ORDER BY p.created_at DESC
      LIMIT 5
      `
    );

    return {
      overview: stats,
      byMethod,
      recent
    };
  }

  /**
   * List payments with filters
   */
  async getPayments(filters = {}) {
    const {
      status,
      payment_method: paymentMethod,
      search,
      page = 1,
      limit = 20
    } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        p.*,
        t.title as task_title,
        c.full_name as client_name,
        c.email as client_email,
        w.full_name as worker_name,
        w.email as worker_email
      FROM payments p
      LEFT JOIN tasks t ON p.task_id = t.id
      LEFT JOIN users c ON p.client_id = c.id
      LEFT JOIN users w ON p.worker_id = w.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }

    if (paymentMethod) {
      query += ' AND p.payment_method = ?';
      params.push(paymentMethod);
    }

    if (search) {
      query += ' AND (t.title LIKE ? OR c.email LIKE ? OR w.email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const payments = await db.query(query, params);

    let countQuery = `
      SELECT COUNT(*) as total
      FROM payments p
      LEFT JOIN tasks t ON p.task_id = t.id
      LEFT JOIN users c ON p.client_id = c.id
      LEFT JOIN users w ON p.worker_id = w.id
      WHERE 1=1
    `;
    const countParams = [];

    if (status) {
      countQuery += ' AND p.status = ?';
      countParams.push(status);
    }

    if (paymentMethod) {
      countQuery += ' AND p.payment_method = ?';
      countParams.push(paymentMethod);
    }

    if (search) {
      countQuery += ' AND (t.title LIKE ? OR c.email LIKE ? OR w.email LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const { total } = await db.get(countQuery, countParams);

    return {
      payments,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async getPaymentById(paymentId) {
    const payment = await Payment.findById(paymentId);

    if (!payment) {
      throw new Error('Payment not found');
    }

    return payment;
  }

  async updatePaymentStatus(paymentId, payload = {}) {
    const allowed = {};
    if (payload.status) {
      allowed.status = payload.status;
    }
    if (payload.transaction_id !== undefined) {
      allowed.transaction_id = payload.transaction_id;
    }
    if (payload.paid_at !== undefined) {
      allowed.paid_at = payload.paid_at;
    }

    if (Object.keys(allowed).length === 0) {
      throw new Error('No valid fields to update');
    }

    await Payment.update(paymentId, allowed);
    return this.getPaymentById(paymentId);
  }

  async getTransactions(filters = {}) {
    const { type, search, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        tr.*,
        u.full_name as user_name,
        u.email as user_email,
        u.type as user_type
      FROM transactions tr
      LEFT JOIN users u ON tr.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (type) {
      query += ' AND tr.type = ?';
      params.push(type);
    }

    if (search) {
      query += ' AND (u.email LIKE ? OR u.full_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY tr.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const transactions = await db.query(query, params);

    let countQuery = `
      SELECT COUNT(*) as total
      FROM transactions tr
      LEFT JOIN users u ON tr.user_id = u.id
      WHERE 1=1
    `;
    const countParams = [];

    if (type) {
      countQuery += ' AND tr.type = ?';
      countParams.push(type);
    }

    if (search) {
      countQuery += ' AND (u.email LIKE ? OR u.full_name LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }

    const { total } = await db.get(countQuery, countParams);

    return {
      transactions,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get categories
   */
  async getCategories() {
    return Category.all({ includeInactive: true });
  }

  /**
   * Create category
   */
  async createCategory(data) {
    return Category.create(data);
  }

  /**
   * Update category
   */
  async updateCategory(categoryId, data) {
    return Category.update(categoryId, data);
  }

  /**
   * Delete category
   */
  async deleteCategory(categoryId) {
    await Category.delete(categoryId);
    return { message: 'Category deleted successfully' };
  }

  async getUsersByIds(userIds = []) {
    const normalized = Array.from(
      new Set(
        (userIds || [])
          .map((id) => parseInt(id, 10))
          .filter((id) => !Number.isNaN(id))
      )
    );

    if (!normalized.length) {
      return [];
    }

    const placeholders = normalized.map(() => '?').join(',');
    return db.query(
      `SELECT id, full_name, email, type, is_verified, is_active, rating, total_reviews
       FROM users
       WHERE id IN (${placeholders})
       ORDER BY type ASC, full_name ASC`,
      normalized
    );
  }
}

module.exports = new AdminService();