const adminService = require('../../services/adminService');

const getTasks = async (req, res, next) => {
  try {
    const result = await adminService.getTasks(req.query);
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const getTaskById = async (req, res, next) => {
  try {
    const task = await adminService.getTaskById(req.params.id);
    res.json({
      success: true,
      data: task
    });
  } catch (error) {
    next(error);
  }
};

const updateTaskStatus = async (req, res, next) => {
  try {
    const allowedFields = {
      status: req.body.status,
      priority: req.body.priority,
      budget: req.body.budget,
      deadline: req.body.deadline,
      is_featured: req.body.is_featured
    };

    const sanitized = Object.fromEntries(
      Object.entries(allowedFields).filter(([, value]) => value !== undefined)
    );

    const task = await adminService.updateTask(req.params.id, sanitized);
    res.json({
      success: true,
      message: 'Task updated successfully',
      data: task
    });
  } catch (error) {
    next(error);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    const result = await adminService.deleteTask(req.params.id);
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTasks,
  getTaskById,
  updateTaskStatus,
  deleteTask
};
