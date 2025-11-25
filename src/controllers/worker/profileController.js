const profileService = require('../../services/profileService');
const logger = require('../../utils/logger');

const getProfile = async (req, res, next) => {
  try {
    const profile = await profileService.getUserProfile(req.user.id);
    res.json({
      success: true,
      data: profile
    });
  } catch (error) {
    next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const profile = await profileService.updateUserProfile(req.user.id, req.body);
    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: profile
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const result = await profileService.changePassword(
      req.user.id,
      currentPassword,
      newPassword
    );
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
};

const getSkills = async (req, res, next) => {
  try {
    const skills = await profileService.getWorkerSkills(req.user.id);
    res.json({
      success: true,
      data: skills
    });
  } catch (error) {
    next(error);
  }
};

const updateSkills = async (req, res, next) => {
  try {
    const skills = await profileService.updateWorkerSkills(req.user.id, req.body.skills);
    logger.info(`Updated skills for worker ${req.user.id}`);
    res.json({
      success: true,
      message: 'Skills updated successfully',
      data: skills
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  getSkills,
  updateSkills
};

