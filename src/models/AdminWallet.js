const db = require('../config/database');

class AdminWallet {
  /**
   * Get or create the admin wallet (singleton - only one record)
   */
  static async getOrCreate() {
    let wallet = await db.get('SELECT * FROM admin_wallets LIMIT 1');

    if (!wallet) {
      const result = await db.run(
        `INSERT INTO admin_wallets (total_revenue, total_commission) VALUES (0, 0)`
      );
      wallet = await this.findById(result.id);
    }

    return wallet;
  }

  static async findById(id) {
    return db.get('SELECT * FROM admin_wallets WHERE id = ?', [id]);
  }

  /**
   * Get the admin wallet (singleton)
   */
  static async get() {
    return this.getOrCreate();
  }

  /**
   * Add revenue (total transaction amount)
   */
  static async addRevenue(amount) {
    const wallet = await this.getOrCreate();
    await db.run(
      `UPDATE admin_wallets 
       SET total_revenue = total_revenue + ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [amount, wallet.id]
    );
    return this.findById(wallet.id);
  }

  /**
   * Add commission (platform fee - 10% of payment)
   */
  static async addCommission(amount) {
    const wallet = await this.getOrCreate();
    await db.run(
      `UPDATE admin_wallets 
       SET total_commission = total_commission + ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [amount, wallet.id]
    );
    return this.findById(wallet.id);
  }

  /**
   * Update both revenue and commission in one transaction
   */
  static async recordTransaction(revenueAmount, commissionAmount) {
    const wallet = await this.getOrCreate();
    await db.run(
      `UPDATE admin_wallets 
       SET total_revenue = total_revenue + ?, 
           total_commission = total_commission + ?, 
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [revenueAmount, commissionAmount, wallet.id]
    );
    return this.findById(wallet.id);
  }
}

module.exports = AdminWallet;

