// src/services/clientWorkerService.js
const db = require('../config/database');
const Worker = require('../models/Worker');

const all = (sql, params = []) => db.query(sql, params);
const get = (sql, params = []) => db.get(sql, params);

const buildHourlyRateExpr = () => `
  CASE 
    WHEN COALESCE(ts.completed_tasks, 0) > 0 THEN 250000
    ELSE 150000
  END
`;

const buildAvailabilityExpr = () => `
  CASE 
    WHEN COALESCE(ts.active_tasks, 0) > 0 THEN 'busy'
    ELSE 'available'
  END
`;

const searchWorkers = async ({
  search = '',
  sort = 'rating',
  minRating,
  minCompleted,
  maxHourlyRate,
  availability,
  category,
  service_id,
  page = 1,
  limit = 12
}) => {
  const pageInt = Math.max(1, parseInt(page, 10) || 1);
  const limitInt = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  const offset = (pageInt - 1) * limitInt;

  const hourlyRateExpr = buildHourlyRateExpr();
  const availabilityExpr = buildAvailabilityExpr();

  let baseQuery = `
    SELECT 
      u.id, u.email, u.full_name, u.phone, u.bio, u.avatar,
      COALESCE(u.rating, 0) AS average_rating,
      COALESCE(u.total_reviews, 0) AS total_reviews,
      u.created_at,
      COALESCE(ts.completed_tasks, 0) AS completed_tasks,
      COALESCE(ts.active_tasks, 0) AS active_tasks,
      COALESCE(ts.total_earned, 0) AS total_earned,
      ${hourlyRateExpr} AS hourly_rate,
      ${availabilityExpr} AS availability
    FROM users u
    LEFT JOIN (
      SELECT 
        ta.worker_id,
        COUNT(CASE WHEN t.status = 'completed' THEN 1 END) AS completed_tasks,
        COUNT(CASE WHEN t.status IN ('assigned','in_progress') THEN 1 END) AS active_tasks,
        SUM(CASE WHEN t.status = 'completed' THEN ta.agreed_price ELSE 0 END) AS total_earned
      FROM task_assignments ta
      LEFT JOIN tasks t ON ta.task_id = t.id
      GROUP BY ta.worker_id
    ) ts ON u.id = ts.worker_id
    WHERE u.type = 'worker' AND u.is_active = 1
  `;

  const params = [];

  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    baseQuery += ` AND (u.full_name LIKE ? OR u.email LIKE ? OR u.bio LIKE ?)`;
    params.push(like, like, like);
  }

  if (minRating) {
    baseQuery += ` AND COALESCE(u.rating, 0) >= ?`;
    params.push(parseFloat(minRating));
  }

  if (minCompleted) {
    baseQuery += ` AND COALESCE(ts.completed_tasks, 0) >= ?`;
    params.push(parseInt(minCompleted, 10));
  }

  if (maxHourlyRate) {
    baseQuery += ` AND ${hourlyRateExpr} <= ?`;
    params.push(parseInt(maxHourlyRate, 10));
  }

  if (availability === 'available') {
    baseQuery += ` AND COALESCE(ts.active_tasks, 0) = 0`;
  } else if (availability === 'busy') {
    baseQuery += ` AND COALESCE(ts.active_tasks, 0) > 0`;
  }

  // Filter by service_id (preferred) - workers who have completed tasks with this service
  if (service_id) {
    const serviceIdValue = service_id.toString().trim();
    if (serviceIdValue && !Number.isNaN(parseInt(serviceIdValue, 10))) {
      baseQuery += `
        AND EXISTS (
          SELECT 1 FROM task_assignments ta
          INNER JOIN tasks t ON ta.task_id = t.id
          WHERE ta.worker_id = u.id
          AND t.service_id = ?
          AND t.status = 'completed'
        )
      `;
      params.push(parseInt(serviceIdValue, 10));
    }
  } else if (category) {
    // Legacy support: filter by category (through skills)
    const categoryValue = category.trim();
    if (categoryValue) {
      const isNumeric = !Number.isNaN(parseInt(categoryValue, 10));
      baseQuery += `
        AND EXISTS (
          SELECT 1 FROM worker_skills ws
          LEFT JOIN skills s ON ws.skill_id = s.id
          LEFT JOIN categories c ON s.category_id = c.id
          WHERE ws.worker_id = u.id
          AND ${
            isNumeric
              ? 'c.id = ?'
              : 'LOWER(c.name) LIKE LOWER(?)'
          }
        )
      `;
      params.push(isNumeric ? parseInt(categoryValue, 10) : `%${categoryValue}%`);
    }
  }

  const orderBy = {
    rating: 'ORDER BY average_rating DESC, u.id DESC',
    completed: 'ORDER BY completed_tasks DESC, u.id DESC',
    recent: 'ORDER BY u.created_at DESC, u.id DESC'
  }[sort] || 'ORDER BY average_rating DESC, u.id DESC';

  const countRes = await get(`SELECT COUNT(*) AS total FROM (${baseQuery}) AS filtered`, params);
  const total = countRes?.total || 0;

  const pagedQuery = `${baseQuery} ${orderBy} LIMIT ? OFFSET ?`;
  const rows = await all(pagedQuery, [...params, limitInt, offset]);

  const workerIds = rows.map(r => r.id);
  const skillsMap = {};
  if (workerIds.length > 0) {
    const placeholders = workerIds.map(() => '?').join(',');
    const skillsSql = `
      SELECT worker_id,
             GROUP_CONCAT(DISTINCT s.name) AS skills,
             GROUP_CONCAT(DISTINCT c.name) AS categories
      FROM worker_skills ws
      LEFT JOIN skills s ON ws.skill_id = s.id
      LEFT JOIN categories c ON s.category_id = c.id
      WHERE ws.worker_id IN (${placeholders})
      GROUP BY worker_id
    `;
    const skillRows = await all(skillsSql, workerIds);
    skillRows.forEach(r => {
      skillsMap[r.worker_id] = {
        skills: r.skills ? r.skills.split(',').map(s => s.trim()) : [],
        categories: r.categories ? r.categories.split(',').map(c => c.trim()) : []
      };
    });
  }

  const workers = rows.map(row => {
    const data = { ...row, ...skillsMap[row.id] };
    return new Worker(data).toJSON();
  });

  return {
    workers,
    pagination: {
      page: pageInt,
      limit: limitInt,
      total,
      totalPages: Math.ceil(total / limitInt) || 1
    }
  };
};

const getWorkerProfile = async (id) => {
  const hourlyRateExpr = buildHourlyRateExpr();
  const availabilityExpr = buildAvailabilityExpr();

  const workerData = await get(`
    SELECT u.*, 
           COALESCE(u.rating, 0) AS average_rating,
           COALESCE(u.total_reviews, 0) AS total_reviews,
           COALESCE(ts.completed_tasks, 0) AS completed_tasks,
           COALESCE(ts.active_tasks, 0) AS active_tasks,
           COALESCE(ts.total_earned, 0) AS total_earned,
           ${hourlyRateExpr} AS hourly_rate,
           ${availabilityExpr} AS availability
    FROM users u
    LEFT JOIN (
      SELECT worker_id,
             COUNT(CASE WHEN t.status = 'completed' THEN 1 END) AS completed_tasks,
             COUNT(CASE WHEN t.status IN ('assigned','in_progress') THEN 1 END) AS active_tasks,
             SUM(CASE WHEN t.status = 'completed' THEN ta.agreed_price ELSE 0 END) AS total_earned
      FROM task_assignments ta
      LEFT JOIN tasks t ON ta.task_id = t.id
      GROUP BY worker_id
    ) ts ON u.id = ts.worker_id
    WHERE u.id = ? AND u.type = 'worker' AND u.is_active = 1
  `, [id]);

  if (!workerData) return null;

  const skillRow = await get(`
    SELECT GROUP_CONCAT(DISTINCT s.name) AS skills,
           GROUP_CONCAT(DISTINCT c.name) AS categories
    FROM worker_skills ws
    LEFT JOIN skills s ON ws.skill_id = s.id
    LEFT JOIN categories c ON s.category_id = c.id
    WHERE ws.worker_id = ?
  `, [id]);

  workerData.skills = skillRow?.skills ? skillRow.skills.split(',').map(s => s.trim()) : [];
  workerData.categories = skillRow?.categories ? skillRow.categories.split(',').map(c => c.trim()) : [];

  return new Worker(workerData).toJSON();
};

module.exports = { searchWorkers, getWorkerProfile };

