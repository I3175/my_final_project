const db = require('../config/database');
const { TASK_STATUS, PAYMENT_STATUS } = require('../config/constants');
const notificationService = require('./notificationService');
const logger = require('../utils/logger');

class TaskService {
  /**
   * Create new task (Client only)
   */
  async createTask(clientId, taskData) {
    const {
      service_id,
      category_id,
      title,
      description,
      budget,
      location,
      deadline,
      required_skills,
      payment_method,
      pricing_type,
      hours,
      unit_amount,
      service_skill_id,
      scheduled_start
    } = taskData;

    // Check if client already has an open task
    const existingOpenTask = await db.get(
      'SELECT id FROM tasks WHERE client_id = ? AND status = ?',
      [clientId, TASK_STATUS.OPEN]
    );

    if (existingOpenTask) {
      throw new Error('Bạn đã có một task đang mở. Vui lòng hoàn thành hoặc hủy task hiện tại trước khi đăng task mới.');
    }

    // Validate budget
    if (budget <= 0) {
      throw new Error('Budget must be greater than 0');
    }

    // Validate service_id is required
    if (!service_id) {
      throw new Error('Service is required');
    }

    // Validate pricing fields based on pricing_type
    if (pricing_type === 'hourly' && (!hours || hours <= 0)) {
      throw new Error('Hours must be greater than 0 for hourly services');
    }

    if (pricing_type === 'unit' && (!unit_amount || unit_amount < 3)) {
      throw new Error('Unit amount must be at least 3 for unit-based services');
    }

    // Convert required_skills array to JSON string if it's an array
    const skillsJson = Array.isArray(required_skills) 
      ? JSON.stringify(required_skills) 
      : (required_skills || null);

    // Set status based on payment method
    const initialStatus = payment_method === 'app' 
      ? TASK_STATUS.PENDING_PAYMENT 
      : TASK_STATUS.OPEN;

    const result = await db.run(
      `INSERT INTO tasks (
        client_id, category_id, service_id, title, description, budget, 
        location, deadline, required_skills, payment_method, pricing_type,
        hours, unit_amount, service_skill_id, scheduled_start, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clientId,
        category_id || null,
        service_id,
        title,
        description || null,
        budget,
        location || null,
        deadline || null,
        skillsJson,
        payment_method || null,
        pricing_type || null,
        hours || null,
        unit_amount || null,
        service_skill_id || null,
        scheduled_start || null,
        initialStatus
      ]
    );

    const task = await this.getTaskById(result.id, clientId);
    
    // Send notification to client only if task is posted (not pending payment)
    if (initialStatus === TASK_STATUS.OPEN) {
      await notificationService.notifyTaskPosted(clientId, result.id, title);
    }
    
    return task;
  }

  /**
   * Get task by ID with details
   */
  async getTaskById(taskId, userId = null) {
    const task = await db.get(
      `SELECT 
        t.*,
        c.name as category_name,
        s.name as service_name,
        s.icon as service_icon,
        s.default_price as service_price,
        s.pricing_type as service_pricing_type,
        u.full_name as client_name,
        u.email as client_email,
        u.phone as client_phone,
        u.rating as client_rating,
        (SELECT COUNT(*) FROM task_applications WHERE task_id = t.id AND status = 'pending') as applications_count
      FROM tasks t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN services s ON t.service_id = s.id
      LEFT JOIN users u ON t.client_id = u.id
      WHERE t.id = ?`,
      [taskId]
    );

    if (!task) {
      throw new Error('Task not found');
    }

    // Parse JSON fields
    if (task.required_skills) {
      task.required_skills = JSON.parse(task.required_skills);
    }
    if (task.attached_files) {
      task.attached_files = JSON.parse(task.attached_files);
    }
    if (task.start_images) {
      task.start_images = JSON.parse(task.start_images);
    }
    if (task.completion_images) {
      task.completion_images = JSON.parse(task.completion_images);
    }

    // Check if user has applied (for workers)
    if (userId) {
      const application = await db.get(
        'SELECT id, status FROM task_applications WHERE task_id = ? AND worker_id = ?',
        [taskId, userId]
      );
      task.user_application = application || null;
    }

    // Fetch assignment details (available to task owner or assigned worker)
    let assignment = await db.get(
      `SELECT 
        ta.*,
        w.full_name as worker_name,
        w.phone as worker_phone,
        w.email as worker_email,
        w.avatar as worker_avatar
      FROM task_assignments ta
      LEFT JOIN users w ON ta.worker_id = w.id
      WHERE ta.task_id = ?`,
      [taskId]
    );

    if (assignment) {
      const viewerIsClient = userId && Number(task.client_id) === Number(userId);
      const viewerIsAssignedWorker = userId && Number(assignment.worker_id) === Number(userId);
      if (!viewerIsClient && !viewerIsAssignedWorker && userId !== null) {
        assignment = null;
      }
    }

    if (assignment) {
      task.assignment = {
        id: assignment.id,
        worker_id: assignment.worker_id,
        worker_name: assignment.worker_name,
        worker_phone: assignment.worker_phone,
        worker_email: assignment.worker_email,
        worker_avatar: assignment.worker_avatar,
        agreed_price: assignment.agreed_price,
        assigned_at: assignment.created_at,
        started_at: assignment.started_at,
        completed_at: assignment.completed_at,
        worker_confirmed: assignment.worker_confirmed,
        client_confirmed: assignment.client_confirmed
      };
      task.worker_confirmed = assignment.worker_confirmed;
      task.client_confirmed = assignment.client_confirmed;
      task.started_at = assignment.started_at;
      task.completed_at = assignment.completed_at;
    } else {
      task.assignment = null;
    }

    // Attach payment info (only if exists)
    const payment = await db.get(
      `SELECT id, status, amount, platform_fee, payment_method, paid_at 
       FROM payments 
       WHERE task_id = ?`,
      [taskId]
    );
    task.payment = payment || null;

    return task;
  }

  /**
   * Get tasks for client (their own tasks)
   */
  async getClientTasks(clientId, filters = {}) {
    const { status, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        t.*,
        c.name as category_name,
        s.name as service_name,
        s.icon as service_icon,
        (SELECT COUNT(*) FROM task_applications WHERE task_id = t.id AND status = 'pending') as applications_count
      FROM tasks t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN services s ON t.service_id = s.id
      WHERE t.client_id = ?
    `;
    const params = [clientId];

    if (status) {
      query += ' AND t.status = ?';
      params.push(status);
    }

    query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const tasks = await db.query(query, params);

    // Parse JSON fields
    tasks.forEach(task => {
      if (task.required_skills) {
        task.required_skills = JSON.parse(task.required_skills);
      }
    });

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM tasks 
      WHERE client_id = ? ${status ? 'AND status = ?' : ''}
    `;
    const countParams = status ? [clientId, status] : [clientId];
    const { total } = await db.get(countQuery, countParams);

    return {
      tasks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get available tasks for workers (browse/search)
   */
  async getAvailableTasks(filters = {}, userId = null) {
    const {
      category_id,
      min_budget,
      max_budget,
      location,
      skills,
      search,
      page = 1,
      limit = 20
    } = filters;

    // Ensure page and limit are integers
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const offset = (pageNum - 1) * limitNum;

    let query = `
      SELECT 
        t.*,
        c.name as category_name,
        s.name as service_name,
        s.icon as service_icon,
        u.full_name as client_name,
        u.rating as client_rating,
        (SELECT COUNT(*) FROM task_applications WHERE task_id = t.id) as applications_count
      FROM tasks t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN services s ON t.service_id = s.id
      LEFT JOIN users u ON t.client_id = u.id
      WHERE t.status IN (?, ?)
    `;
    // Query both 'open' and 'waiting' status (both mean available tasks)
    // 'waiting' is legacy/default status, 'open' is new status
    const params = [TASK_STATUS.OPEN, 'waiting'];

    // Category filter
    if (category_id) {
      query += ' AND t.category_id = ?';
      params.push(parseInt(category_id, 10));
    }

    // Budget filters
    if (min_budget) {
      query += ' AND t.budget >= ?';
      params.push(parseFloat(min_budget));
    }
    if (max_budget) {
      query += ' AND t.budget <= ?';
      params.push(parseFloat(max_budget));
    }

    // Location filter
    if (location) {
      query += ' AND t.location LIKE ?';
      params.push(`%${location}%`);
    }

    // Search in title and description
    if (search) {
      query += ' AND (t.title LIKE ? OR t.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
    params.push(limitNum, offset);

    let tasks = await db.query(query, params);

    // Parse JSON fields and check user application
    for (let task of tasks) {
      if (task.required_skills) {
        task.required_skills = JSON.parse(task.required_skills);
      }

      // Check if user has applied
      if (userId) {
        const application = await db.get(
          'SELECT id, status FROM task_applications WHERE task_id = ? AND worker_id = ?',
          [task.id, userId]
        );
        task.user_application = application || null;
      }
    }

    // Filter by skills if provided
    if (skills && skills.length > 0) {
      tasks = tasks.filter(task => {
        if (!task.required_skills) return true;
        return skills.some(skill => 
          task.required_skills.some(rs => 
            rs.toLowerCase().includes(skill.toLowerCase())
          )
        );
      });
    }

    // Get total count with same filters
    // Query both 'open' and 'waiting' status (both mean available tasks)
    let countQuery = `SELECT COUNT(*) as total FROM tasks WHERE status IN (?, ?)`;
    const countParams = [TASK_STATUS.OPEN, 'waiting'];
    
    if (category_id) {
      countQuery += ' AND category_id = ?';
      countParams.push(parseInt(category_id, 10));
    }
    
    if (min_budget) {
      countQuery += ' AND budget >= ?';
      countParams.push(parseFloat(min_budget));
    }
    
    if (max_budget) {
      countQuery += ' AND budget <= ?';
      countParams.push(parseFloat(max_budget));
    }
    
    if (location) {
      countQuery += ' AND location LIKE ?';
      countParams.push(`%${location}%`);
    }
    
    if (search) {
      countQuery += ' AND (title LIKE ? OR description LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }

    const { total } = await db.get(countQuery, countParams);

    return {
      tasks,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    };
  }

  /**
   * Update task (Client only)
   */
  async updateTask(taskId, clientId, updates) {
    // Check ownership
    const task = await db.get(
      'SELECT id, client_id, status FROM tasks WHERE id = ?',
      [taskId]
    );

    if (!task) {
      throw new Error('Task not found');
    }

    if (task.client_id !== clientId) {
      throw new Error('You do not have permission to update this task');
    }

    // Cannot update if already assigned (check both 'open' and 'waiting' as available statuses)
    if (task.status !== TASK_STATUS.OPEN && task.status !== 'waiting') {
      throw new Error('Cannot update task that is already assigned or completed');
    }

    const allowedFields = [
      'title', 'description', 'budget', 'location', 
      'deadline', 'category_id', 'required_skills'
    ];

    const fields = [];
    const values = [];

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        if (key === 'required_skills' && Array.isArray(updates[key])) {
          values.push(JSON.stringify(updates[key]));
        } else {
          values.push(updates[key]);
        }
      }
    });

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(taskId);

    await db.run(
      `UPDATE tasks SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values
    );

    return this.getTaskById(taskId, clientId);
  }

  /**
   * Delete task (Client only)
   */
  async deleteTask(taskId, clientId) {
    const task = await db.get(
      'SELECT id, client_id, status FROM tasks WHERE id = ?',
      [taskId]
    );

    if (!task) {
      throw new Error('Task not found');
    }

    if (task.client_id !== clientId) {
      throw new Error('You do not have permission to delete this task');
    }

    // Cannot delete if already assigned (check both 'open' and 'waiting' as available statuses)
    if (task.status !== TASK_STATUS.OPEN && task.status !== 'waiting') {
      throw new Error('Cannot delete task that is already assigned or in progress');
    }

    // Get task title before deletion
    const taskTitle = task.title || `Task #${taskId}`;

    await db.run('DELETE FROM tasks WHERE id = ?', [taskId]);

    // Send notification
    await notificationService.notifyTaskDeleted(clientId, taskTitle);

    return { message: 'Task deleted successfully' };
  }

  /**
   * Update task status
   */
  async updateTaskStatus(taskId, status) {
    const validStatuses = Object.values(TASK_STATUS);
    
    if (!validStatuses.includes(status)) {
      throw new Error('Invalid task status');
    }

    // Get current task to check old status
    const currentTask = await db.get(
      'SELECT id, client_id, title, status FROM tasks WHERE id = ?',
      [taskId]
    );

    if (!currentTask) {
      throw new Error('Task not found');
    }

    const oldStatus = currentTask.status;

    await db.run(
      'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, taskId]
    );

    // Send notification if status changed
    if (oldStatus !== status) {
      await notificationService.notifyTaskStatusChanged(
        currentTask.client_id,
        taskId,
        currentTask.title,
        oldStatus,
        status
      );
    }

    return this.getTaskById(taskId);
  }

  /**
   * Update task by worker (for updating actual_unit_amount and completion_images)
   */
  async updateTaskByWorker(taskId, workerId, updates = {}) {
    const payload = updates || {};
    const logMeta = {
      taskId,
      workerId,
      requestedStatus: payload.status,
      actualUnitAmount: payload.actual_unit_amount,
      startImagesCount: Array.isArray(payload.start_images) ? payload.start_images.length : undefined,
      completionImagesCount: Array.isArray(payload.completion_images) ? payload.completion_images.length : undefined,
      payloadKeys: Object.keys(payload)
    };

    logger.info('taskService.updateTaskByWorker called', logMeta);

    try {
      // Verify worker is assigned to this task
      const assignment = await db.get(
        `SELECT ta.*, t.status as task_status, t.pricing_type
         FROM task_assignments ta
         JOIN tasks t ON ta.task_id = t.id
         WHERE ta.task_id = ? AND ta.worker_id = ?`,
        [taskId, workerId]
      );

      if (!assignment) {
        throw new Error('Task not found or you are not assigned to this task');
      }

      const allowedFields = ['actual_unit_amount', 'completion_images'];
      const fields = [];
      const values = [];
      const startImages =
        Array.isArray(payload.start_images) && payload.start_images.length
          ? payload.start_images.filter(Boolean)
          : null;

      // Handle status update (start task)
      if (payload.status === 'in_progress') {
        // Only allow starting task if current status is 'accepted'
        if (assignment.task_status !== TASK_STATUS.ACCEPTED) {
          throw new Error('Can only start task that is in accepted status');
        }
        if (!startImages || startImages.length === 0) {
          throw new Error('Vui lòng upload ít nhất một ảnh khi bắt đầu task');
        }
        fields.push('status = ?');
        values.push(TASK_STATUS.IN_PROGRESS);
        fields.push('start_images = ?');
        values.push(JSON.stringify(startImages));
        // Also update started_at in task_assignments
        await db.run(
          `UPDATE task_assignments SET started_at = CURRENT_TIMESTAMP WHERE task_id = ? AND worker_id = ?`,
          [taskId, workerId]
        );
      }

      // Handle other fields
      Object.keys(payload).forEach(key => {
        if (allowedFields.includes(key)) {
          fields.push(`${key} = ?`);
          if (key === 'completion_images' && Array.isArray(payload[key])) {
            values.push(JSON.stringify(payload[key]));
          } else {
            values.push(payload[key]);
          }
        }
      });

      // Only allow other updates for accepted or in_progress tasks
      if (fields.length === 0 && payload.status !== 'in_progress') {
        throw new Error('No valid fields to update');
      }

      // If updating other fields (not status), check task status
      if (payload.status !== 'in_progress' && fields.length > 0) {
        if (![TASK_STATUS.ACCEPTED, TASK_STATUS.IN_PROGRESS].includes(assignment.task_status)) {
          throw new Error('Can only update task that is accepted or in progress');
        }
      }

      // Validate actual_unit_amount for unit pricing
      if (payload.actual_unit_amount !== undefined && assignment.pricing_type !== 'unit') {
        throw new Error('actual_unit_amount can only be set for unit pricing tasks');
      }

      if (fields.length > 0) {
        values.push(taskId);
        await db.run(
          `UPDATE tasks SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          values
        );
      }

      const updatedTask = await this.getTaskById(taskId, workerId);
      logger.info('taskService.updateTaskByWorker succeeded', {
        ...logMeta,
        resultingStatus: updatedTask.status
      });
      return updatedTask;
    } catch (error) {
      logger.error('taskService.updateTaskByWorker failed', {
        ...logMeta,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Worker confirms task completion (with images)
   */
  async confirmTaskCompletion(taskId, workerId, completionImages) {
    // Verify worker is assigned to this task
    const assignment = await db.get(
      `SELECT ta.*, t.status as task_status, t.payment_method
       FROM task_assignments ta
       JOIN tasks t ON ta.task_id = t.id
       WHERE ta.task_id = ? AND ta.worker_id = ?`,
      [taskId, workerId]
    );

    if (!assignment) {
      throw new Error('Task not found or you are not assigned to this task');
    }

    // Only allow confirmation for accepted or in_progress tasks
    if (assignment.task_status !== TASK_STATUS.IN_PROGRESS) {
      throw new Error('Chỉ có thể xác nhận hoàn tất khi task đang ở trạng thái đang thực hiện');
    }

    if (!assignment.started_at) {
      throw new Error('Vui lòng bắt đầu task trước khi xác nhận hoàn tất');
    }

    // Require completion images
    if (!completionImages || !Array.isArray(completionImages) || completionImages.length === 0) {
      throw new Error('Vui lòng upload ít nhất một ảnh hoàn thành công việc');
    }

    // Update task with completion images
    await db.run(
      'UPDATE tasks SET completion_images = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [JSON.stringify(completionImages), TASK_STATUS.COMPLETED, taskId]
    );

    // Mark worker as confirmed
    await db.run(
      'UPDATE task_assignments SET worker_confirmed = 1, completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE task_id = ? AND worker_id = ?',
      [taskId, workerId]
    );

    return this.getTaskById(taskId, workerId);
  }

  /**
   * Get worker's task assignments
   */
  async getWorkerTasks(workerId, filters = {}) {
    const { status, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        t.*,
        ta.agreed_price,
        ta.started_at,
        ta.completed_at,
        ta.worker_confirmed,
        ta.client_confirmed,
        c.name as category_name,
        s.name as service_name,
        u.full_name as client_name,
        u.rating as client_rating,
        u.phone as client_phone
      FROM task_assignments ta
      JOIN tasks t ON ta.task_id = t.id
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN services s ON t.service_id = s.id
      JOIN users u ON t.client_id = u.id
      WHERE ta.worker_id = ?
    `;
    const params = [workerId];

    if (status) {
      query += ' AND t.status = ?';
      params.push(status);
    }

    query += ' ORDER BY ta.started_at DESC, ta.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    let assignments = await db.query(query, params);

    // Parse JSON fields
    for (let assignment of assignments) {
      if (assignment.required_skills) {
        assignment.required_skills = JSON.parse(assignment.required_skills);
      }
      if (assignment.start_images) {
        assignment.start_images = JSON.parse(assignment.start_images);
      }
      if (assignment.completion_images) {
        assignment.completion_images = JSON.parse(assignment.completion_images);
      }
    }

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM task_assignments ta
      JOIN tasks t ON ta.task_id = t.id
      WHERE ta.worker_id = ? ${status ? 'AND t.status = ?' : ''}
    `;
    const countParams = status ? [workerId, status] : [workerId];
    const { total } = await db.get(countQuery, countParams);

    return {
      tasks: assignments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get historical task timeline for a worker
   */
  async getWorkerTaskHistory(workerId, filters = {}) {
    const { status, limit = 25 } = filters;
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 25, 1), 100);

    let query = `
      SELECT 
        t.id,
        t.title,
        t.status,
        t.category_id,
        c.name as category_name,
        t.location,
        t.budget,
        t.start_images,
        t.completion_images,
        ta.agreed_price,
        ta.created_at as assigned_at,
        ta.started_at,
        ta.completed_at,
        ta.worker_confirmed,
        ta.client_confirmed,
        p.status as payment_status,
        p.amount as payment_amount,
        p.paid_at
      FROM task_assignments ta
      JOIN tasks t ON ta.task_id = t.id
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN payments p ON p.task_id = t.id
      WHERE ta.worker_id = ?
    `;
    const params = [workerId];

    if (status) {
      query += ' AND t.status = ?';
      params.push(status);
    }

    query += `
      ORDER BY 
        COALESCE(ta.completed_at, ta.started_at, ta.created_at) DESC,
        t.updated_at DESC
      LIMIT ?
    `;
    params.push(limitNum);

    const parseJsonArray = (value) => {
      if (!value) return [];
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    const rows = await db.query(query, params);
    const history = rows.map((row) => {
      const timeline = [];

      if (row.assigned_at) {
        timeline.push({
          key: 'assigned',
          label: 'Nhận task',
          at: row.assigned_at,
          status: 'info'
        });
      }

      if (row.started_at) {
        timeline.push({
          key: 'started',
          label: 'Bắt đầu công việc',
          at: row.started_at,
          status: 'primary'
        });
      }

      if (row.completed_at) {
        timeline.push({
          key: 'worker_completed',
          label: 'Hoàn tất & gửi bằng chứng',
          at: row.completed_at,
          status: 'success'
        });
      }

      if (row.client_confirmed) {
        timeline.push({
          key: 'client_confirmed',
          label: 'Client xác nhận xong',
          at: row.completed_at || row.paid_at || row.started_at,
          status: 'success'
        });
      }

      if (row.payment_status === PAYMENT_STATUS.COMPLETED && row.paid_at) {
        timeline.push({
          key: 'paid',
          label: 'Thanh toán cho worker',
          at: row.paid_at,
          status: 'success'
        });
      }

      timeline.sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0));

      return {
        ...row,
        start_images: parseJsonArray(row.start_images),
        completion_images: parseJsonArray(row.completion_images),
        timeline
      };
    });

    const summary = history.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.status === TASK_STATUS.COMPLETED) {
          acc.completed += 1;
        }
        if (item.payment_status === PAYMENT_STATUS.COMPLETED) {
          acc.paid += 1;
        }
        return acc;
      },
      { total: 0, completed: 0, paid: 0 }
    );

    return { history, summary };
  }

  /**
   * Get task statistics for client
   */
  async getClientTaskStats(clientId) {
    const stats = await db.get(
      `SELECT 
        COUNT(*) as total_tasks,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_tasks,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted_tasks,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_tasks,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_tasks,
        SUM(budget) as total_budget_posted
      FROM tasks 
      WHERE client_id = ?`,
      [clientId]
    );

    return stats;
  }
}

module.exports = new TaskService();