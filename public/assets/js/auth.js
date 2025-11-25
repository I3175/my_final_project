// auth.js

const Auth = {
  /**
   * Check if user is authenticated
   */
  isAuthenticated() {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    return !!(token && user);
  },

  /**
   * Get current user
   */
  getUser() {
    try {
      const userStr = localStorage.getItem('user');
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  /**
   * Get token
   */
  getToken() {
    return localStorage.getItem('token');
  },

  /**
   * Set auth data
   */
  setAuth(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },

  /**
   * Clear auth data
   */
  clearAuth() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  /**
   * Logout
   */
  logout() {
    // Disconnect socket to set status offline
    if (window.TaskMasterRealtime && window.TaskMasterRealtime.socket) {
      window.TaskMasterRealtime.socket.disconnect();
      window.TaskMasterRealtime.socket = null;
    }
    
    this.clearAuth();
    window.location.href = '/';
  },

  /**
   * Require authentication (redirect if not logged in)
   */
  requireAuth(allowedRoles = []) {
    if (!this.isAuthenticated()) {
      window.location.href = '/';
      return false;
    }

    if (allowedRoles.length > 0) {
      const user = this.getUser();
      if (!user || !allowedRoles.includes(user.type)) {
        // Redirect immediately based on user type
        const userType = user?.type || 'client';
        if (userType === 'client') {
          window.location.href = '/client/index.html';
        } else if (userType === 'admin') {
          window.location.href = '/admin/index.html';
        } else {
          window.location.href = '/';
        }
        return false;
      }
    }

    return true;
  }
};

// Make available globally
if (typeof window !== 'undefined') {
  window.Auth = Auth;
}