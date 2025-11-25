// src/controllers/worker/taskController.js
const taskService = require('../../services/taskService');
const applicationService = require('../../services/applicationService');
const logger = require('../../utils/logger');

/**
 * @swagger
 * /api/worker/tasks:
 *   get:
 *     tags: [Worker]
 *     summary: Browse available tasks
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category_id
 *         schema:
 *           type: integer
 *       - in: query
 *         name: min_budget
 *         schema:
 *           type: number
 *       - in: query
 *         name: max_budget
 *         schema:
 *           type: number
 *       - in: query
 *         name: location
 *         schema:
 *           type: string
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Available tasks retrieved
 */
const getAvailableTasks = async (req, res, next) => {
  try {
    const result = await taskService.getAvailableTasks(req.query, req.user.id);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/tasks/{id}:
 *   get:
 *     tags: [Worker]
 *     summary: Get task details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Task details retrieved
 */
const getTaskById = async (req, res, next) => {
  try {
    const task = await taskService.getTaskById(req.params.id, req.user.id);
    
    res.json({
      success: true,
      data: task
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/tasks/{id}/apply:
 *   post:
 *     tags: [Worker]
 *     summary: Apply to task
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               proposed_price:
 *                 type: number
 *               cover_letter:
 *                 type: string
 *               estimated_days:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Application submitted successfully
 */
const applyToTask = async (req, res, next) => {
  try {
    const application = await applicationService.applyToTask(
      req.user.id,
      req.params.id,
      req.body
    );
    
    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: application
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/applications:
 *   get:
 *     tags: [Worker]
 *     summary: Get worker's applications
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, accepted, rejected, withdrawn]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Applications retrieved successfully
 */
const getMyApplications = async (req, res, next) => {
  try {
    const result = await applicationService.getWorkerApplications(
      req.user.id,
      req.query
    );
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/tasks/my:
 *   get:
 *     tags: [Worker]
 *     summary: Get worker's assigned tasks
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [accepted, in_progress, completed, cancelled]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Tasks retrieved successfully
 */
const getMyTasks = async (req, res, next) => {
  try {
    const result = await taskService.getWorkerTasks(
      req.user.id,
      req.query
    );
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/tasks/history:
 *   get:
 *     tags: [Worker]
 *     summary: Get historical task timeline for worker
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 25
 *     responses:
 *       200:
 *         description: Task history retrieved successfully
 */
const getTaskHistory = async (req, res, next) => {
  try {
    const result = await taskService.getWorkerTaskHistory(
      req.user.id,
      req.query
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/applications/{id}:
 *   get:
 *     tags: [Worker]
 *     summary: Get application details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Application details retrieved
 */
const getApplicationById = async (req, res, next) => {
  try {
    const application = await applicationService.getApplicationById(req.params.id);
    
    // Verify ownership
    if (application.worker_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
    
    res.json({
      success: true,
      data: application
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/applications/{id}/withdraw:
 *   post:
 *     tags: [Worker]
 *     summary: Withdraw application
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Application withdrawn successfully
 */
const withdrawApplication = async (req, res, next) => {
  try {
    const result = await applicationService.withdrawApplication(
      req.params.id,
      req.user.id
    );
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/applications/stats:
 *   get:
 *     tags: [Worker]
 *     summary: Get application statistics
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved
 */
const getApplicationStats = async (req, res, next) => {
  try {
    const stats = await applicationService.getWorkerApplicationStats(req.user.id);
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/tasks/{id}/update:
 *   put:
 *     tags: [Worker]
 *     summary: Update task details (actual_unit_amount, completion_images)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               actual_unit_amount:
 *                 type: number
 *                 description: Actual unit amount (for unit pricing tasks like Laundry)
 *               completion_images:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Array of image URLs showing completed work
 *     responses:
 *       200:
 *         description: Task updated successfully
 */
const updateTask = async (req, res, next) => {
  try {
    const payload = req.body || {};
    logger.info('Worker requested to update task', {
      workerId: req.user.id,
      taskId: req.params.id,
      status: payload.status,
      actualUnitAmount: payload.actual_unit_amount,
      payloadKeys: Object.keys(payload),
      startImagesCount: Array.isArray(payload.start_images) ? payload.start_images.length : undefined,
      completionImagesCount: Array.isArray(payload.completion_images) ? payload.completion_images.length : undefined
    });

    const task = await taskService.updateTaskByWorker(
      req.params.id,
      req.user.id,
      payload
    );
    
    logger.info('Worker updated task successfully', {
      workerId: req.user.id,
      taskId: req.params.id,
      taskStatus: task.status
    });

    res.json({
      success: true,
      message: 'Task updated successfully',
      data: task
    });
  } catch (error) {
    logger.error('Worker failed to update task', {
      workerId: req.user.id,
      taskId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/tasks/{id}/confirm-completion:
 *   post:
 *     tags: [Worker]
 *     summary: Confirm task completion with images
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - completion_images
 *             properties:
 *               completion_images:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Array of image URLs showing completed work
 *     responses:
 *       200:
 *         description: Task completion confirmed successfully
 */
const confirmCompletion = async (req, res, next) => {
  try {
    const { completion_images } = req.body;
    logger.info('Worker confirming task completion', {
      workerId: req.user.id,
      taskId: req.params.id,
      completionImagesCount: Array.isArray(completion_images) ? completion_images.length : undefined
    });
    
    if (!completion_images || !Array.isArray(completion_images) || completion_images.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng upload ít nhất một ảnh hoàn thành công việc'
      });
    }

    const task = await taskService.confirmTaskCompletion(
      req.params.id,
      req.user.id,
      completion_images
    );
    logger.info('Worker confirmed completion successfully', {
      workerId: req.user.id,
      taskId: req.params.id
    });
    
    res.json({
      success: true,
      message: 'Đã xác nhận hoàn tất đơn hàng. Đang chờ client xác nhận.',
      data: task
    });
  } catch (error) {
    logger.error('Worker failed to confirm completion', {
      workerId: req.user.id,
      taskId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * @swagger
 * /api/worker/tasks/{id}/accept:
 *   post:
 *     tags: [Worker]
 *     summary: Accept task directly (without application)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Task accepted successfully
 */
const acceptTaskDirectly = async (req, res, next) => {
  try {
    const assignment = await applicationService.acceptTaskDirectly(
      req.user.id,
      req.params.id
    );
    
    res.json({
      success: true,
      message: 'Đã nhận task thành công',
      data: assignment
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAvailableTasks,
  getTaskById,
  applyToTask,
  getMyApplications,
  getMyTasks,
   getTaskHistory,
  getApplicationById,
  withdrawApplication,
  getApplicationStats,
  updateTask,
  confirmCompletion,
  acceptTaskDirectly
};