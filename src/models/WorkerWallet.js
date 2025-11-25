const db = require('../config/database');

class WorkerWallet {
  static async findOrCreate(workerId) {
    let wallet = await db.get(
      'SELECT * FROM worker_wallets WHERE worker_id = ?',
      [workerId]
    );

    if (!wallet) {
      const result = await db.run(
        `INSERT INTO worker_wallets (
          worker_id, credit_balance, cash_balance, maintenance_fee,
          operating_capital, total_earnings
        ) VALUES (?, 0, 0, 0, 0, 0)`,
        [workerId]
      );
      wallet = await this.findById(result.id);
    }

    return wallet;
  }

  static async findById(id) {
    return db.get('SELECT * FROM worker_wallets WHERE id = ?', [id]);
  }

  static async findByWorkerId(workerId) {
    return db.get('SELECT * FROM worker_wallets WHERE worker_id = ?', [workerId]);
  }

  static async update(workerId, updates) {
    const allowedFields = [
      'credit_balance',
      'cash_balance',
      'maintenance_fee',
      'operating_capital',
      'total_earnings'
    ];

    const fields = [];
    const values = [];

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ${key} + ?`);
        values.push(updates[key]);
      }
    });

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    await db.run(
      `UPDATE worker_wallets 
       SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP 
       WHERE worker_id = ?`,
      [...values, workerId]
    );

    return this.findByWorkerId(workerId);
  }

  static async set(workerId, updates) {
    const allowedFields = [
      'credit_balance',
      'cash_balance',
      'maintenance_fee',
      'operating_capital',
      'total_earnings'
    ];

    const fields = [];
    const values = [];

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        values.push(updates[key]);
      }
    });

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    await db.run(
      `UPDATE worker_wallets 
       SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP 
       WHERE worker_id = ?`,
      [...values, workerId]
    );

    return this.findByWorkerId(workerId);
  }
}

module.exports = WorkerWallet;

