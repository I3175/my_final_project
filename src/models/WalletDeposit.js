const db = require('../config/database');

class WalletDeposit {
  static async create(data) {
    const result = await db.run(
      `INSERT INTO wallet_deposits (
        user_id,
        amount,
        order_code,
        provider,
        bank_code,
        payment_url,
        status,
        expires_at,
        metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.user_id,
        data.amount,
        data.order_code,
        data.provider || 'vnpay',
        data.bank_code || null,
        data.payment_url || null,
        data.status || 'pending',
        data.expires_at || null,
        data.metadata ? JSON.stringify(data.metadata) : null
      ]
    );

    return this.findById(result.id);
  }

  static async findById(id) {
    return db.get('SELECT * FROM wallet_deposits WHERE id = ?', [id]);
  }

  static async findByOrderCode(orderCode) {
    return db.get('SELECT * FROM wallet_deposits WHERE order_code = ?', [orderCode]);
  }

  static async update(id, payload = {}) {
    const fields = [];
    const params = [];

    Object.entries(payload).forEach(([key, value]) => {
      fields.push(`${key} = ?`);
      params.push(value);
    });

    if (!fields.length) {
      return this.findById(id);
    }

    params.push(id);
    await db.run(
      `UPDATE wallet_deposits 
       SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      params
    );

    return this.findById(id);
  }

  static async markPaid(id, payload = {}) {
    return this.update(id, {
      status: 'paid',
      paid_at: payload.paid_at || new Date().toISOString(),
      vnp_transaction_no: payload.vnp_transaction_no || null,
      vnp_response_code: payload.vnp_response_code || '00',
      bank_code: payload.bank_code || null,
      metadata: payload.metadata ? JSON.stringify(payload.metadata) : null
    });
  }

  static async markFailed(id, payload = {}) {
    return this.update(id, {
      status: 'failed',
      vnp_response_code: payload.vnp_response_code || null,
      vnp_transaction_no: payload.vnp_transaction_no || null,
      paid_at: payload.paid_at || null,
      metadata: payload.metadata ? JSON.stringify(payload.metadata) : null
    });
  }
}

module.exports = WalletDeposit;

