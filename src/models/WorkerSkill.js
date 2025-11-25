const db = require('../config/database');

class WorkerSkill {
  static async findByWorker(workerId) {
    if (!workerId) return [];
    return db.query(
      `SELECT
         ws.skill_id AS id,
         s.name AS name,
         s.category_id,
         c.name AS category_name
       FROM worker_skills ws
       LEFT JOIN skills s ON ws.skill_id = s.id
       LEFT JOIN categories c ON s.category_id = c.id
       WHERE ws.worker_id = ?
       ORDER BY c.name ASC, s.name ASC`,
      [workerId]
    );
  }

  static async replaceForWorker(workerId, skillIds = []) {
    if (!workerId) {
      throw new Error('Worker id is required');
    }

    const normalized = Array.from(
      new Set(
        (skillIds || [])
          .map((id) => parseInt(id, 10))
          .filter((id) => !Number.isNaN(id))
      )
    );

    await db.run('BEGIN TRANSACTION');
    try {
      await db.run('DELETE FROM worker_skills WHERE worker_id = ?', [workerId]);

      if (normalized.length) {
        for (const skillId of normalized) {
          await db.run(
            `INSERT INTO worker_skills (worker_id, skill_id)
             VALUES (?, ?)`,
            [workerId, skillId]
          );
        }
      }

      await db.run('COMMIT');
    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }

    return this.findByWorker(workerId);
  }
}

module.exports = WorkerSkill;

