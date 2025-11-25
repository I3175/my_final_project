const db = require('../config/database');

class Category {
  static async findById(id) {
    if (!id) return null;
    return db.get('SELECT * FROM categories WHERE id = ?', [id]);
  }

  static async all({ includeInactive = false } = {}) {
    let query = 'SELECT * FROM categories';
    const params = [];

    if (!includeInactive) {
      query += ' WHERE is_active = 1';
    }

    query += ' ORDER BY name ASC';
    return db.query(query, params);
  }

  static async create({ name, description = null, icon = null, is_active = 1 }) {
    if (!name) {
      throw new Error('Category name is required');
    }

    const result = await db.run(
      `INSERT INTO categories (name, description, icon, is_active)
       VALUES (?, ?, ?, ?)`,
      [name.trim(), description || null, icon || null, is_active ? 1 : 0]
    );

    return this.findById(result.id);
  }

  static async update(id, updates = {}) {
    if (!id) {
      throw new Error('Category id is required');
    }

    const fields = [];
    const values = [];
    const allowed = ['name', 'description', 'icon', 'is_active'];

    Object.entries(updates).forEach(([key, value]) => {
      if (!allowed.includes(key)) return;
      fields.push(`${key} = ?`);
      values.push(key === 'name' ? value?.trim() : value);
    });

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(id);
    await db.run(
      `UPDATE categories
       SET ${fields.join(', ')},
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  static async delete(id) {
    if (!id) {
      throw new Error('Category id is required');
    }

    const taskCount = await this.countTasks(id);
    if (taskCount > 0) {
      throw new Error('Cannot delete category with existing tasks');
    }

    await db.run('DELETE FROM categories WHERE id = ?', [id]);
    return true;
  }

  static async countTasks(categoryId) {
    if (!categoryId) return 0;
    const row = await db.get(
      'SELECT COUNT(*) as count FROM tasks WHERE category_id = ?',
      [categoryId]
    );
    return row?.count || 0;
  }
}

module.exports = Category;

