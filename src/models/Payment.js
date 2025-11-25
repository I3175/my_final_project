const db = require('../config/database');

class Payment {
  static async create(paymentData) {
    const result = await db.run(
      `INSERT INTO payments (
        task_id,
        client_id,
        worker_id,
        amount,
        platform_fee,
        payment_method,
        status,
        transaction_id,
        paid_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        paymentData.task_id,
        paymentData.client_id,
        paymentData.worker_id,
        paymentData.amount,
        paymentData.platform_fee || 0,
        paymentData.payment_method || 'cash',
        paymentData.status || 'pending',
        paymentData.transaction_id || null,
        paymentData.paid_at || null
      ]
    );

    return this.findById(result.id);
  }

  static async findById(id) {
    return db.get(
      `SELECT 
        p.*,
        t.title as task_title,
        c.full_name as client_name,
        w.full_name as worker_name
      FROM payments p
      JOIN tasks t ON p.task_id = t.id
      JOIN users c ON p.client_id = c.id
      LEFT JOIN users w ON p.worker_id = w.id
      WHERE p.id = ?`,
      [id]
    );
  }

  static async findByTask(taskId) {
    return db.get(
      `SELECT 
        p.*,
        t.title as task_title,
        c.full_name as client_name,
        w.full_name as worker_name
      FROM payments p
      JOIN tasks t ON p.task_id = t.id
      JOIN users c ON p.client_id = c.id
      LEFT JOIN users w ON p.worker_id = w.id
      WHERE p.task_id = ?`,
      [taskId]
    );
  }

  static async update(id, updates) {
    const fields = [];
    const values = [];

    Object.entries(updates).forEach(([key, value]) => {
      fields.push(`${key} = ?`);
      values.push(value);
    });

    if (fields.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    await db.run(
      `UPDATE payments 
       SET ${fields.join(', ')}
       WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  static async listByClient(clientId, filters = {}) {
    const { status, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        p.*,
        t.title as task_title,
        t.status as task_status,
        w.full_name as worker_name,
        w.email as worker_email
      FROM payments p
      JOIN tasks t ON p.task_id = t.id
      LEFT JOIN users w ON p.worker_id = w.id
      WHERE p.client_id = ?
    `;
    const params = [clientId];

    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }

    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const items = await db.query(query, params);

    const countQuery = `
      SELECT COUNT(*) as total
      FROM payments
      WHERE client_id = ? ${status ? 'AND status = ?' : ''}
    `;
    const countParams = status ? [clientId, status] : [clientId];
    const { total } = await db.get(countQuery, countParams);

    const summary = await db.get(
      `SELECT 
        COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) as total_paid,
        COALESCE(SUM(platform_fee), 0) as total_platform_fee,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed_count,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending_count
      FROM payments
      WHERE client_id = ?`,
      [clientId]
    );

    return {
      items,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / limit)
      },
      summary
    };
  }

  static async listByWorker(workerId, filters = {}) {
    const { status, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        p.*,
        t.title as task_title,
        t.status as task_status,
        c.full_name as client_name,
        c.email as client_email
      FROM payments p
      JOIN tasks t ON p.task_id = t.id
      JOIN users c ON p.client_id = c.id
      WHERE p.worker_id = ?
    `;
    const params = [workerId];

    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }

    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const items = await db.query(query, params);

    const countQuery = `
      SELECT COUNT(*) as total
      FROM payments
      WHERE worker_id = ? ${status ? 'AND status = ?' : ''}
    `;
    const countParams = status ? [workerId, status] : [workerId];
    const { total } = await db.get(countQuery, countParams);

    const summary = await db.get(
      `SELECT 
        COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) as total_earned,
        COALESCE(SUM(platform_fee), 0) as total_platform_fee,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed_count,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending_count
      FROM payments
      WHERE worker_id = ?`,
      [workerId]
    );

    return {
      items,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / limit)
      },
      summary
    };
  }
}

module.exports = Payment;

