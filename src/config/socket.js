// Socket.IO instance will be set by server.js
let ioInstance = null;

module.exports = {
  setIO(io) {
    ioInstance = io;
  },
  
  getIO() {
    return ioInstance;
  },
  
  emitPaymentUpdate(userId, paymentData) {
    if (ioInstance) {
      ioInstance.to(`user_${userId}`).emit('payment_updated', paymentData);
    }
  },
  
  emitTaskUpdate(userId, taskData) {
    if (ioInstance) {
      ioInstance.to(`user_${userId}`).emit('task_updated', taskData);
    }
  },
  
  emitNotification(userId, notificationData) {
    if (ioInstance) {
      ioInstance.to(`user_${userId}`).emit('notification', notificationData);
    }
  }
};

