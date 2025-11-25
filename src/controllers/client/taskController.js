const taskService = require('../../services/taskService');
const applicationService = require('../../services/applicationService');

/**
 * @swagger
 * /api/client/tasks:
 *   post:
 *     tags: [Client]
 *     summary: Create new task
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - budget
 *             properties:
 *               category_id:
 *                 type: integer
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               budget:
 *                 type: number
 *               location:
 *                 type: string
 *               deadline:
 *                 type: string
 *                 format: date-time
 *               required_skills:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Task created successfully
 */
const createTask = async (req, res, next) => {
  try {
    const task = await taskService.createTask(req.user.id, req.body);
    
    res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: task
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/client/tasks:
 *   get:
 *     tags: [Client]
 *     summary: Get client's tasks
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [open, assigned, in_progress, completed, cancelled]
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
    const result = await taskService.getClientTasks(req.user.id, req.query);
    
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
 * /api/client/tasks/{id}:
 *   get:
 *     tags: [Client]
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
    const taskId = req.params.id;
    const clientId = req.user.id;

    // Lấy task + kiểm tra quyền sở hữu
    const task = await taskService.getTaskById(taskId, clientId);
    
    if (!task || task.client_id !== clientId) {
      return res.status(404).json({
        success: false,
        message: 'Task not found or access denied'
      });
    }

    // LẤY THÊM DANH SÁCH APPLICATIONS CHO TASK NÀY
    const applications = await applicationService.getTaskApplications(taskId, clientId);

    // TRẢ VỀ ĐÚNG FORMAT FRONTEND ĐANG CHỜ
    res.json({
      success: true,
      data: {
        task,           // ← task object
        applications    // ← mảng applications (có worker_name, rating, v.v.)
      }
    });
  } catch (error) {
    console.error('getTaskById error:', error);
    next(error);
  }
};

/**
 * @swagger
 * /api/client/tasks/{id}:
 *   put:
 *     tags: [Client]
 *     summary: Update task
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
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               budget:
 *                 type: number
 *               location:
 *                 type: string
 *               deadline:
 *                 type: string
 *               required_skills:
 *                 type: array
 *     responses:
 *       200:
 *         description: Task updated successfully
 */
const updateTask = async (req, res, next) => {
  try {
    const task = await taskService.updateTask(req.params.id, req.user.id, req.body);
    
    res.json({
      success: true,
      message: 'Task updated successfully',
      data: task
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/client/tasks/{id}:
 *   delete:
 *     tags: [Client]
 *     summary: Delete task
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
 *         description: Task deleted successfully
 */
const deleteTask = async (req, res, next) => {
  try {
    const result = await taskService.deleteTask(req.params.id, req.user.id);
    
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
 * /api/client/tasks/{id}/applications:
 *   get:
 *     tags: [Client]
 *     summary: Get task applications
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
 *         description: Applications retrieved successfully
 */
const getTaskApplications = async (req, res, next) => {
  try {
    const applications = await applicationService.getTaskApplications(
      req.params.id,
      req.user.id
    );
    
    res.json({
      success: true,
      data: applications
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/client/tasks/{taskId}/applications/{appId}/accept:
 *   post:
 *     tags: [Client]
 *     summary: Accept application
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Application accepted
 */
const acceptApplication = async (req, res, next) => {
  try {
    // Support both route formats: /tasks/:taskId/applications/:appId/accept and /applications/:appId/accept
    const applicationId = req.params.appId;
    
    const application = await applicationService.updateApplicationStatus(
      applicationId,
      req.user.id,
      'accepted'
    );
    
    res.json({
      success: true,
      message: 'Application accepted successfully. Task has been assigned to worker.',
      data: application
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/client/tasks/{taskId}/applications/{appId}/reject:
 *   post:
 *     tags: [Client]
 *     summary: Reject application
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Application rejected
 */
const rejectApplication = async (req, res, next) => {
  try {
    // Support both route formats: /tasks/:taskId/applications/:appId/reject and /applications/:appId/reject
    const applicationId = req.params.appId;
    
    const application = await applicationService.updateApplicationStatus(
      applicationId,
      req.user.id,
      'rejected'
    );
    
    res.json({
      success: true,
      message: 'Application rejected',
      data: application
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/client/tasks/stats:
 *   get:
 *     tags: [Client]
 *     summary: Get task statistics
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved
 */
const getTaskStats = async (req, res, next) => {
  try {
    const stats = await taskService.getClientTaskStats(req.user.id);
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTask,
  getMyTasks,
  getTaskById,
  updateTask,
  deleteTask,
  getTaskApplications,
  acceptApplication,
  rejectApplication,
  getTaskStats
};