const db = require('../config/database');

class Transaction {
  static async create(transactionData) {
    const result = await db.run(
      `INSERT INTO transactions (
        user_id,
        type,
        amount,
        balance_after,
        reference_id,
        description
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        transactionData.user_id,
        transactionData.type,
        transactionData.amount,
        transactionData.balance_after || null,
        transactionData.reference_id || null,
        transactionData.description || null
      ]
    );

    return this.findById(result.id);
  }

  static async findById(id) {
    return db.get('SELECT * FROM transactions WHERE id = ?', [id]);
  }

  static async listByUser(userId, filters = {}) {
    const { type, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT *
      FROM transactions
      WHERE user_id = ?
    `;
    const params = [userId];

    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const items = await db.query(query, params);

    const countQuery = `
      SELECT COUNT(*) as total
      FROM transactions
      WHERE user_id = ? ${type ? 'AND type = ?' : ''}
    `;
    const countParams = type ? [userId, type] : [userId];
    const { total } = await db.get(countQuery, countParams);

    return {
      items,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async getTotalsByType(userId) {
    return db.query(
      `SELECT type, COALESCE(SUM(amount), 0) as total
       FROM transactions
       WHERE user_id = ?
       GROUP BY type`,
      [userId]
    );
  }
}

module.exports = Transaction;

