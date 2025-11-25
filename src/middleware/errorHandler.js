const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  // Default error
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  
  // SQLite errors
  if (err.code === 'SQLITE_CONSTRAINT') {
    statusCode = 400;
    message = 'Database constraint violation';
    
    if (err.message.includes('UNIQUE')) {
      message = 'Record already exists';
    }
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = err.message;
  }

  // 👉 Ghi log lỗi ra file
  logger.error(message, {
    statusCode,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method
  });

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

/**
 * 404 Not Found handler
 */
const notFound = (req, res) => {
  logger.warn('Route not found', {
    path: req.originalUrl,
    method: req.method
  });

  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
};

module.exports = errorHandler;
module.exports.notFound = notFound;