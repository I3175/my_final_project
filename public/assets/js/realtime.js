class TaskMasterRealtime {
  constructor() {
    this.socket = null;
    this.rootListeners = [];
    this.hasRegisteredHandlers = false;
    this.onlineUsers = new Set();
    this.userStatusListeners = new Set();
    this.notificationListeners = new Set();
  }

  init() {
    if (this.socket || typeof io === 'undefined') return this.socket;

    const token = localStorage.getItem('token');
    if (!token) return null;

    this.socket = io(resolveSocketBase(), { auth: { token } });
    this.registerHandlers();
    return this.socket;
  }

  getSocket() {
    if (this.socket) return this.socket;
    return this.init();
  }

  attachSocket(socket) {
    if (!socket) return null;
    this.socket = socket;
    this.registerHandlers();
    return this.socket;
  }

  registerHandlers() {
    if (!this.socket || this.hasRegisteredHandlers) return;

    this.socket.on('connected', (payload = {}) => {
      this.seedOnlineUsers(payload.onlineUsers || []);
    });

    this.socket.on('user_status', (payload = {}) => {
      this.updateUserStatus(payload.userId, payload.isOnline);
    });

    this.socket.on('disconnect', () => {
      this.onlineUsers.clear();
      this.emitUserStatus();
    });

    this.socket.on('root_notification', (payload) => {
      this.rootListeners.forEach((listener) => {
        try {
          listener(payload);
        } catch (error) {
          console.error('Root notification listener error', error);
        }
      });

      if (window.utils && payload && payload.title && payload.message) {
        const severity = payload.severity || 'info';
        const type =
          severity === 'danger'
            ? 'error'
            : severity === 'success'
            ? 'success'
            : 'info';
        const icon = this.getSeverityIcon(severity);
        utils.toast(
          `${icon} ${payload.title}: ${payload.message}`,
          type
        );
      }
    });

    // Payment update handler
    this.socket.on('payment_updated', (payload) => {
      if (window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('payment_updated', { detail: payload }));
      }
    });

    // Task update handler
    this.socket.on('task_updated', (payload) => {
      if (window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('task_updated', { detail: payload }));
      }
    });

    // User-specific notifications
    this.socket.on('notification', (payload = {}) => {
      this.notificationListeners.forEach((listener) => {
        try {
          listener(payload);
        } catch (error) {
          console.error('Notification listener error', error);
        }
      });

      if (window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('user_notification', { detail: payload }));
      }
    });

    this.hasRegisteredHandlers = true;
  }

  seedOnlineUsers(list = []) {
    this.onlineUsers = new Set(
      (list || [])
        .map((id) => parseInt(id, 10))
        .filter((id) => !Number.isNaN(id))
    );
    this.emitUserStatus();
  }

  updateUserStatus(userId, isOnline) {
    const parsedId = parseInt(userId, 10);
    if (Number.isNaN(parsedId)) return;

    if (isOnline) {
      this.onlineUsers.add(parsedId);
    } else {
      this.onlineUsers.delete(parsedId);
    }

    this.emitUserStatus({ userId: parsedId, isOnline: this.onlineUsers.has(parsedId) });
  }

  emitUserStatus(detail = {}) {
    this.userStatusListeners.forEach((listener) => {
      try {
        listener({
          ...detail,
          onlineUsers: this.getOnlineUsers()
        });
      } catch (error) {
        console.error('User status listener failed', error);
      }
    });

    this.syncPresenceBadges();
  }

  onRootNotification(listener) {
    if (typeof listener === 'function') {
      this.rootListeners.push(listener);
    }
  }

  onUserStatus(listener) {
    if (typeof listener !== 'function') return () => {};
    this.userStatusListeners.add(listener);
    return () => this.userStatusListeners.delete(listener);
  }

  onNotification(listener) {
    if (typeof listener !== 'function') return () => {};
    this.notificationListeners.add(listener);
    return () => this.notificationListeners.delete(listener);
  }

  isOnline(userId) {
    if (!userId) return false;
    return this.onlineUsers.has(parseInt(userId, 10));
  }

  getOnlineUsers() {
    return Array.from(this.onlineUsers);
  }

  syncPresenceBadges(root) {
    if (typeof document === 'undefined') return;
    const scope = root || document;
    const nodes = scope.querySelectorAll('[data-user-online]');
    if (!nodes.length) return;

    nodes.forEach((node) => {
      const id = parseInt(node.dataset.userOnline, 10);
      const isOnline = this.isOnline(id);
      node.classList.toggle('is-online', isOnline);
      node.classList.toggle('is-offline', !isOnline);
      if (node.dataset.userOnlineLabel === 'text') {
        node.textContent = isOnline
          ? node.dataset.onlineText || 'Online'
          : node.dataset.offlineText || 'Offline';
      }
    });
  }

  getSeverityIcon(severity) {
    switch (severity) {
      case 'success':
        return '✅';
      case 'warning':
        return '⚠️';
      case 'danger':
        return '🚨';
      default:
        return '🔔';
    }
  }
}

function resolveSocketBase() {
  if (typeof window !== 'undefined' && window.API_SOCKET_BASE) {
    return window.API_SOCKET_BASE;
  }
  // Use current window location if available (for zrok/public URLs)
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin;
  }
  return 'http://localhost:3000';
}

if (typeof window !== 'undefined') {
  if (!window.TaskMasterRealtime) {
    window.TaskMasterRealtime = new TaskMasterRealtime();
    document.addEventListener('DOMContentLoaded', () => {
      window.TaskMasterRealtime.init();
    });
  }
}

