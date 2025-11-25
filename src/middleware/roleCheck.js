const { USER_TYPES } = require('../config/constants');

/**
 * Check if user has required role(s)
 * @param {Array|String} allowedRoles - Single role or array of roles
 */
const checkRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    // Convert single role to array
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!roles.includes(req.user.type)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This endpoint requires ${roles.join(' or ')} role, but you are ${req.user.type}.`
      });
    }

    next();
  };
};

/**
 * Check if user is client
 */
const isClient = checkRole(USER_TYPES.CLIENT);

/**
 * Check if user is worker
 */
const isWorker = checkRole(USER_TYPES.WORKER);

/**
 * Check if user is admin
 */
const isAdmin = checkRole(USER_TYPES.ADMIN);

/**
 * Check if user is client or admin
 */
const isClientOrAdmin = checkRole([USER_TYPES.CLIENT, USER_TYPES.ADMIN]);

/**
 * Check if user is worker or admin
 */
const isWorkerOrAdmin = checkRole([USER_TYPES.WORKER, USER_TYPES.ADMIN]);

module.exports = {
  checkRole,
  isClient,
  isWorker,
  isAdmin,
  isClientOrAdmin,
  isWorkerOrAdmin
};