const db = require('../config/database');
const { APPLICATION_STATUS, TASK_STATUS } = require('../config/constants');
const paymentService = require('./paymentService');
const notificationService = require('./notificationService');
const socketConfig = require('../config/socket');

class ApplicationService {
  /**
   * Apply to a task (Worker only)
   */
  async applyToTask(workerId, taskId, applicationData) {
    const { proposed_price, cover_letter, estimated_days } = applicationData;

    // Check if worker has an active task that is NOT completed
    const activeTask = await db.get(
      `SELECT t.id, t.budget, ta.agreed_price, ta.worker_confirmed, ta.client_confirmed
       FROM task_assignments ta
       JOIN tasks t ON ta.task_id = t.id
       WHERE ta.worker_id = ? AND t.status IN (?, ?)`,
      [workerId, TASK_STATUS.ACCEPTED, TASK_STATUS.IN_PROGRESS]
    );

    if (activeTask) {
      // Only require the worker to confirm completion before taking a new task
      const workerFinished = activeTask.worker_confirmed === 1;
      if (!workerFinished) {
        throw new Error('Bạn đã có một task đang thực hiện. Vui lòng hoàn thành task hiện tại (xác nhận hoàn thành) trước khi nhận task mới.');
      }
    }

    // Check if task exists and is open
    const task = await db.get(
      'SELECT id, status, budget, client_id FROM tasks WHERE id = ?',
      [taskId]
    );

    if (!task) {
      throw new Error('Task not found');
    }

    // Accept both 'open' and 'waiting' status (both mean task is available)
    if (task.status !== TASK_STATUS.OPEN && task.status !== 'waiting') {
      throw new Error('This task is no longer accepting applications');
    }

    // Check if worker already applied
    const existingApp = await db.get(
      'SELECT id FROM task_applications WHERE task_id = ? AND worker_id = ?',
      [taskId, workerId]
    );

    if (existingApp) {
      throw new Error('You have already applied to this task');
    }

    // Check worker balance must be greater than task amount
    const worker = await db.get(
      'SELECT balance FROM users WHERE id = ?',
      [workerId]
    );

    if (!worker) {
      throw new Error('Worker not found');
    }

    const taskAmount = Number(proposed_price || task.budget);
    if (worker.balance <= taskAmount) {
      throw new Error(`Số dư ví phải lớn hơn số tiền của task. Cần: ${(taskAmount + 1).toLocaleString('vi-VN')}đ, hiện có: ${worker.balance.toLocaleString('vi-VN')}đ`);
    }

    // Validate proposed price
    if (proposed_price && proposed_price <= 0) {
      throw new Error('Proposed price must be greater than 0');
    }

    // Create application
    const result = await db.run(
      `INSERT INTO task_applications (
        task_id, worker_id, proposed_price, cover_letter, 
        estimated_days, status
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        taskId,
        workerId,
        proposed_price || task.budget,
        cover_letter || null,
        estimated_days || null,
        APPLICATION_STATUS.PENDING
      ]
    );

    // TODO: Send notification to client
    // await notificationService.notifyNewApplication(task.client_id, result.id);

    return this.getApplicationById(result.id);
  }

  /**
   * Get application by ID
   */
  async getApplicationById(applicationId) {
    const application = await db.get(
      `SELECT 
        a.*,
        t.title as task_title,
        t.budget as task_budget,
        t.client_id,
        w.full_name as worker_name,
        w.email as worker_email,
        w.rating as worker_rating,
        w.total_reviews as worker_total_reviews,
        w.bio as worker_bio
      FROM task_applications a
      JOIN tasks t ON a.task_id = t.id
      JOIN users w ON a.worker_id = w.id
      WHERE a.id = ?`,
      [applicationId]
    );

    if (!application) {
      throw new Error('Application not found');
    }

    return application;
  }

  /**
   * Get applications for a task (Client view)
   */
  async getTaskApplications(taskId, clientId) {
    // Verify client owns the task
    const task = await db.get(
      'SELECT client_id FROM tasks WHERE id = ?',
      [taskId]
    );

    if (!task) {
      throw new Error('Task not found');
    }

    if (task.client_id !== clientId) {
      throw new Error('You do not have permission to view these applications');
    }

    const applications = await db.query(
      `SELECT 
        a.*,
        w.full_name as worker_name,
        w.email as worker_email,
        w.rating as worker_rating,
        w.total_reviews as worker_total_reviews,
        w.bio as worker_bio,
        w.avatar as worker_avatar,
        (SELECT COUNT(*) FROM task_assignments WHERE worker_id = w.id) as completed_tasks
      FROM task_applications a
      JOIN users w ON a.worker_id = w.id
      WHERE a.task_id = ?
      ORDER BY 
        CASE a.status 
          WHEN 'pending' THEN 1 
          WHEN 'accepted' THEN 2 
          WHEN 'rejected' THEN 3 
          ELSE 4 
        END,
        a.created_at DESC`,
      [taskId]
    );

    return applications;
  }

  /**
   * Get worker's applications
   */
  async getWorkerApplications(workerId, filters = {}) {
    const { status, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        a.*,
        t.title as task_title,
        t.description as task_description,
        t.budget as task_budget,
        t.location as task_location,
        t.status as task_status,
        c.name as category_name,
        u.full_name as client_name,
        u.rating as client_rating
      FROM task_applications a
      JOIN tasks t ON a.task_id = t.id
      LEFT JOIN categories c ON t.category_id = c.id
      JOIN users u ON t.client_id = u.id
      WHERE a.worker_id = ?
    `;
    const params = [workerId];

    if (status) {
      query += ' AND a.status = ?';
      params.push(status);
    }

    query += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const applications = await db.query(query, params);

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM task_applications 
      WHERE worker_id = ? ${status ? 'AND status = ?' : ''}
    `;
    const countParams = status ? [workerId, status] : [workerId];
    const { total } = await db.get(countQuery, countParams);

    return {
      applications,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Update application status (for accepting/rejecting)
   */
  async updateApplicationStatus(applicationId, clientId, status) {
    const validStatuses = Object.values(APPLICATION_STATUS);
    
    if (!validStatuses.includes(status)) {
      throw new Error('Invalid application status');
    }

    // Get application and verify ownership
    const application = await db.get(
      `SELECT a.*, t.client_id, t.status as task_status, t.id as task_id, t.budget as task_budget
       FROM task_applications a
       JOIN tasks t ON a.task_id = t.id
       WHERE a.id = ?`,
      [applicationId]
    );

    if (!application) {
      throw new Error('Application not found');
    }

    if (application.client_id !== clientId) {
      throw new Error('You do not have permission to update this application');
    }

    // Validate application status
    if (application.status !== APPLICATION_STATUS.PENDING && status === APPLICATION_STATUS.ACCEPTED) {
      throw new Error('Can only accept pending applications');
    }

    // Validate task status (accept both 'open' and 'waiting' as available statuses)
    if (status === APPLICATION_STATUS.ACCEPTED && 
        application.task_status !== TASK_STATUS.OPEN && 
        application.task_status !== 'waiting') {
      throw new Error('Task is no longer open for assignment');
    }

    let agreedAmount = application.proposed_price || application.task_budget;

    if (status === APPLICATION_STATUS.ACCEPTED) {
      await paymentService.ensureWorkerCanAccept(application.worker_id, agreedAmount);
    }

    // Check if task already has an assignment
    if (status === APPLICATION_STATUS.ACCEPTED) {
      const existingAssignment = await db.get(
        'SELECT id FROM task_assignments WHERE task_id = ?',
        [application.task_id]
      );
      if (existingAssignment) {
        throw new Error('Task has already been assigned to another worker');
      }
    }

    await db.run(
      'UPDATE task_applications SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, applicationId]
    );

    // If accepting, create task assignment and update task status
    if (status === APPLICATION_STATUS.ACCEPTED) {
      // Create task assignment
      await db.run(
        `INSERT INTO task_assignments (
          task_id, worker_id, application_id, agreed_price, started_at
        ) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          application.task_id,
          application.worker_id,
          applicationId,
          agreedAmount || 0
        ]
      );

      // Update task status to accepted
      await db.run(
        'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [TASK_STATUS.ACCEPTED, application.task_id]
      );

      // Reject all other pending applications for this task
      await this.rejectOtherApplications(application.task_id, application.worker_id);

      // Get payment method from task
      const task = await db.get('SELECT payment_method FROM tasks WHERE id = ?', [application.task_id]);
      const paymentMethod = task?.payment_method || 'direct';

      await paymentService.createPendingPayment({
        taskId: application.task_id,
        clientId: application.client_id,
        workerId: application.worker_id,
        amount: agreedAmount || 0,
        paymentMethod: paymentMethod
      });

      // Notify client that worker has accepted the task
      try {
        const task = await db.get('SELECT title FROM tasks WHERE id = ?', [application.task_id]);
        const worker = await db.get('SELECT full_name FROM users WHERE id = ?', [application.worker_id]);
        if (task && worker) {
          const notificationId = await notificationService.notifyClientTaskAssigned(
            application.task_id,
            application.client_id,
            worker.full_name || 'Worker',
            task.title
          );
          
          // Emit real-time notification
          const notification = await db.get('SELECT * FROM notifications WHERE id = ?', [notificationId]);
          if (notification) {
            socketConfig.emitNotification(application.client_id, {
              id: notification.id,
              type: notification.type,
              title: notification.title,
              message: notification.content,
              content: notification.content,
              link: notification.link,
              created_at: notification.created_at
            });
          }
        }
      } catch (notifyError) {
        console.error('Failed to notify client about task assignment', notifyError);
      }
    }

    // TODO: Notify worker
    // await notificationService.notifyApplicationUpdate(application.worker_id, applicationId, status);

    return this.getApplicationById(applicationId);
  }

  /**
   * Withdraw application (Worker)
   */
  async withdrawApplication(applicationId, workerId) {
    const application = await db.get(
      'SELECT id, worker_id, status FROM task_applications WHERE id = ?',
      [applicationId]
    );

    if (!application) {
      throw new Error('Application not found');
    }

    if (application.worker_id !== workerId) {
      throw new Error('You do not have permission to withdraw this application');
    }

    if (application.status !== APPLICATION_STATUS.PENDING) {
      throw new Error('Can only withdraw pending applications');
    }

    await db.run(
      'UPDATE task_applications SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [APPLICATION_STATUS.WITHDRAWN, applicationId]
    );

    return { message: 'Application withdrawn successfully' };
  }

  /**
   * Reject all other applications when one is accepted
   */
  async rejectOtherApplications(taskId, acceptedWorkerId) {
    await db.run(
      `UPDATE task_applications 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE task_id = ? AND worker_id != ? AND status = ?`,
      [APPLICATION_STATUS.REJECTED, taskId, acceptedWorkerId, APPLICATION_STATUS.PENDING]
    );
  }

  /**
   * Get application statistics for worker
   */
  async getWorkerApplicationStats(workerId) {
    const stats = await db.get(
      `SELECT 
        COUNT(*) as total_applications,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
        SUM(CASE WHEN status = 'withdrawn' THEN 1 ELSE 0 END) as withdrawn
      FROM task_applications 
      WHERE worker_id = ?`,
      [workerId]
    );

    return stats;
  }

  /**
   * Accept task directly (without application) - Worker only
   * Only allows accepting if worker has no active tasks OR has completed previous task
   */
  async acceptTaskDirectly(workerId, taskId) {
    // Check if worker has an active task that is NOT completed
    const activeTask = await db.get(
      `SELECT t.id, t.budget, ta.agreed_price, ta.worker_confirmed, ta.client_confirmed
       FROM task_assignments ta
       JOIN tasks t ON ta.task_id = t.id
       WHERE ta.worker_id = ? AND t.status IN (?, ?)`,
      [workerId, TASK_STATUS.ACCEPTED, TASK_STATUS.IN_PROGRESS]
    );

    if (activeTask) {
      // Only require the worker to confirm completion before taking a new task
      const workerFinished = activeTask.worker_confirmed === 1;
      if (!workerFinished) {
        throw new Error('Bạn đã có một task đang thực hiện. Vui lòng hoàn thành task hiện tại (xác nhận hoàn thành) trước khi nhận task mới.');
      }
    }

    // Check if task exists and is open
    const task = await db.get(
      'SELECT id, status, budget, client_id FROM tasks WHERE id = ?',
      [taskId]
    );

    if (!task) {
      throw new Error('Task not found');
    }

    // Accept both 'open' and 'waiting' status (both mean task is available)
    if (task.status !== TASK_STATUS.OPEN && task.status !== 'waiting') {
      throw new Error('Task này không còn nhận worker mới');
    }

    // Check if task already has an assignment
    const existingAssignment = await db.get(
      'SELECT id FROM task_assignments WHERE task_id = ?',
      [taskId]
    );
    if (existingAssignment) {
      throw new Error('Task đã được gán cho worker khác');
    }

    // Check worker balance must be greater than task amount
    const worker = await db.get(
      'SELECT balance FROM users WHERE id = ?',
      [workerId]
    );

    if (!worker) {
      throw new Error('Worker not found');
    }

    const taskAmount = Number(task.budget);
    if (worker.balance <= taskAmount) {
      throw new Error(`Số dư ví phải lớn hơn số tiền của task. Cần: ${(taskAmount + 1).toLocaleString('vi-VN')}đ, hiện có: ${worker.balance.toLocaleString('vi-VN')}đ`);
    }

    // Ensure worker can accept (check balance)
    await paymentService.ensureWorkerCanAccept(workerId, taskAmount);

    // Create task assignment directly (no application needed)
    await db.run(
      `INSERT INTO task_assignments (
        task_id, worker_id, application_id, agreed_price, started_at
      ) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [
        taskId,
        workerId,
        null, // No application
        taskAmount
      ]
    );

    // Update task status to accepted
    await db.run(
      'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [TASK_STATUS.ACCEPTED, taskId]
    );

    // Get payment method from task
    const taskWithPayment = await db.get('SELECT payment_method FROM tasks WHERE id = ?', [taskId]);
    const paymentMethod = taskWithPayment?.payment_method || 'direct';

    // Create pending payment
    await paymentService.createPendingPayment({
      taskId: taskId,
      clientId: task.client_id,
      workerId: workerId,
      amount: taskAmount,
      paymentMethod: paymentMethod
    });

    // Notify client that worker has accepted the task
    try {
      const worker = await db.get('SELECT full_name FROM users WHERE id = ?', [workerId]);
      if (task && worker) {
        const notificationId = await notificationService.notifyClientTaskAssigned(
          taskId,
          task.client_id,
          worker.full_name || 'Worker',
          task.title || 'Task'
        );
        
        // Emit real-time notification
        const notification = await db.get('SELECT * FROM notifications WHERE id = ?', [notificationId]);
        if (notification) {
          socketConfig.emitNotification(task.client_id, {
            id: notification.id,
            type: notification.type,
            title: notification.title,
            message: notification.content,
            content: notification.content,
            link: notification.link,
            created_at: notification.created_at
          });
        }
      }
    } catch (notifyError) {
      console.error('Failed to notify client about task assignment', notifyError);
    }

    // Return task assignment info
    const assignment = await db.get(
      `SELECT ta.*, t.title, t.budget
       FROM task_assignments ta
       JOIN tasks t ON ta.task_id = t.id
       WHERE ta.task_id = ? AND ta.worker_id = ?`,
      [taskId, workerId]
    );

    return assignment;
  }
}

module.exports = new ApplicationService();