const db = require('../config/database');

class Skill {
  static async all() {
    return db.query(
      `SELECT s.*, c.name AS category_name
       FROM skills s
       LEFT JOIN categories c ON c.id = s.category_id
       ORDER BY s.name ASC`
    );
  }

  static async findById(id) {
    if (!id) return null;
    return db.get('SELECT * FROM skills WHERE id = ?', [id]);
  }

  static async findByIds(ids = []) {
    const normalized = (ids || [])
      .map((id) => parseInt(id, 10))
      .filter((id) => !Number.isNaN(id));

    if (!normalized.length) return [];

    const placeholders = normalized.map(() => '?').join(',');
    return db.query(
      `SELECT * FROM skills WHERE id IN (${placeholders}) ORDER BY name ASC`,
      normalized
    );
  }

  static async findByCategory(categoryId) {
    if (!categoryId) return [];
    return db.query(
      `SELECT * FROM skills
       WHERE category_id = ?
       ORDER BY name ASC`,
      [categoryId]
    );
  }

  static async create({ name, category_id }) {
    if (!name) {
      throw new Error('Skill name is required');
    }

    const result = await db.run(
      `INSERT INTO skills (name, category_id)
       VALUES (?, ?)`,
      [name.trim(), category_id || null]
    );

    return this.findById(result.id);
  }

  static async update(id, updates = {}) {
    if (!id) {
      throw new Error('Skill id is required');
    }

    const fields = [];
    const values = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name?.trim());
    }

    if (updates.category_id !== undefined) {
      fields.push('category_id = ?');
      values.push(updates.category_id);
    }

    if (!fields.length) {
      throw new Error('No valid fields to update');
    }

    values.push(id);
    await db.run(
      `UPDATE skills
       SET ${fields.join(', ')},
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  static async delete(id) {
    if (!id) {
      throw new Error('Skill id is required');
    }

    await db.run('DELETE FROM worker_skills WHERE skill_id = ?', [id]);
    await db.run('DELETE FROM skills WHERE id = ?', [id]);
    return true;
  }
}

module.exports = Skill;

