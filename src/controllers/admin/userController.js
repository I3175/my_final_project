const adminService = require('../../services/adminService');

const getUsers = async (req, res, next) => {
  try {
    const result = await adminService.getUsers(req.query);
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await adminService.getUserById(req.params.id);
    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const updated = await adminService.updateUserStatus(req.params.id, req.body);
    res.json({
      success: true,
      message: 'User updated successfully',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const result = await adminService.deleteUser(req.params.id);
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
};

const getOnlineUsers = async (req, res, next) => {
  try {
    const chatService = req.app.get('chatService');
    const ids = chatService ? chatService.getOnlineUsersList() : [];
    
    // Filter out invalid IDs and get users
    const users = ids.length > 0 ? await adminService.getUsersByIds(ids) : [];

    res.json({
      success: true,
      data: {
        total: users.length,
        users
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  getOnlineUsers
};
