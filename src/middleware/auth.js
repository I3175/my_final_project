const { verifyToken } = require('../utils/jwt');
const db = require('../config/database');
const logger = require('../utils/logger');

/**
 * Authenticate user with JWT token
 */
const authenticate = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.error('Authentication failed', { error: 'No token provided' });
      return res.status(401).json({
        success: false,
        message: 'No token provided. Please login.'
      });
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify token
    const decoded = verifyToken(token);

    // Get user from database
    const user = await db.get(
      'SELECT id, email, type, full_name, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Account has been deactivated'
      });
    }

    // Attach user to request
    req.user = user;
    // Log khi xác thực thành công
    // logger.info('Authentication successful', {
    //   userId: user.id,
    //   email: user.email,
    //   type: user.type
    // });
    next();
  } catch (error) {
    logger.error('Authentication failed', {
      message: error.message,
      stack: error.stack
    });
    return res.status(401).json({
      success: false,
      message: error.message || 'Authentication failed'
    });
  }
};

/**
 * Optional authentication - doesn't fail if no token
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = verifyToken(token);
      
      const user = await db.get(
        'SELECT id, email, type, full_name, is_active FROM users WHERE id = ?',
        [decoded.userId]
      );

      if (user && user.is_active) {
        req.user = user;
      }
    }
    
    next();
  } catch (error) {
    logger.debug('Optional authentication skipped', { error: error.message });
    next();
  }
};

module.exports = {
  authenticate,
  optionalAuth
};