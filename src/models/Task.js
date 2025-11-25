const db = require('../config/database');

class Task {
  static async create(taskData) {
    const result = await db.run(
      `INSERT INTO tasks (
        client_id, category_id, service_id, title, description, budget, 
        location, deadline, required_skills, payment_method, pricing_type,
        hours, unit_amount, service_skill_id, scheduled_start, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        taskData.client_id,
        taskData.category_id || null,
        taskData.service_id || null,
        taskData.title,
        taskData.description || null,
        taskData.budget,
        taskData.location || null,
        taskData.deadline || null,
        taskData.required_skills ? JSON.stringify(taskData.required_skills) : null,
        taskData.payment_method || null,
        taskData.pricing_type || null,
        taskData.hours || null,
        taskData.unit_amount || null,
        taskData.service_skill_id || null,
        taskData.scheduled_start || null,
        taskData.status || 'open'
      ]
    );
    
    return this.findById(result.id);
  }

  static async findById(id) {
    const task = await db.get(
      `SELECT t.*, u.full_name as client_name, u.email as client_email,
              c.name as category_name, s.name as service_name, s.icon as service_icon
       FROM tasks t
       LEFT JOIN users u ON t.client_id = u.id
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN services s ON t.service_id = s.id
       WHERE t.id = ?`,
      [id]
    );

    if (task) {
      if (task.required_skills) {
      task.required_skills = JSON.parse(task.required_skills);
      }
      if (task.start_images) {
        task.start_images = JSON.parse(task.start_images);
      }
      if (task.completion_images) {
        task.completion_images = JSON.parse(task.completion_images);
      }
    }

    return task;
  }

  static async findAll(filters = {}) {
    let query = `
      SELECT t.*, u.full_name as client_name, c.name as category_name
      FROM tasks t
      LEFT JOIN users u ON t.client_id = u.id
      LEFT JOIN categories c ON t.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (filters.status) {
      query += ' AND t.status = ?';
      params.push(filters.status);
    }

    if (filters.client_id) {
      query += ' AND t.client_id = ?';
      params.push(filters.client_id);
    }

    if (filters.category_id) {
      query += ' AND t.category_id = ?';
      params.push(filters.category_id);
    }

    if (filters.search) {
      query += ' AND (t.title LIKE ? OR t.description LIKE ?)';
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }

    query += ' ORDER BY t.created_at DESC';

    const tasks = await db.all(query, params);
    
    return tasks.map(task => ({
      ...task,
      required_skills: task.required_skills ? JSON.parse(task.required_skills) : []
    }));
  }

  static async update(id, updates) {
    if (updates.required_skills) {
      updates.required_skills = JSON.stringify(updates.required_skills);
    }

    const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updates);
    
    await db.run(
      `UPDATE tasks SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [...values, id]
    );
    
    return this.findById(id);
  }

  static async updateStatus(id, status) {
    await db.run(
      'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, id]
    );
    
    return this.findById(id);
  }

  static async delete(id) {
    return await db.run('DELETE FROM tasks WHERE id = ?', [id]);
  }

  static async findByWorker(workerId) {
    return await db.all(
      `SELECT t.*, ta.agreed_price, ta.started_at, u.full_name as client_name
       FROM tasks t
       INNER JOIN task_assignments ta ON t.id = ta.task_id
       LEFT JOIN users u ON t.client_id = u.id
       WHERE ta.worker_id = ?
       ORDER BY t.created_at DESC`,
      [workerId]
    );
  }
}

module.exports = Task;