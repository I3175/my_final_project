const components = {
  // Task card
  taskCard(task) {
    return `
      <div class="task-card" data-id="${task.id}">
        <div class="task-header">
          <h3>${task.title}</h3>
          <span class="status-badge ${utils.getStatusClass(task.status)}">
            ${utils.getStatusLabel(task.status)}
          </span>
        </div>
        <p class="task-description">${utils.truncate(task.description)}</p>
        <div class="task-meta">
          <span class="budget">${utils.formatCurrency(task.budget)}</span>
          <span class="category">${task.category_name || 'Uncategorized'}</span>
          <span class="date">${utils.timeAgo(task.created_at)}</span>
        </div>
        <div class="task-actions">
          <button onclick="viewTask(${task.id})" class="btn btn-primary">
            View Details
          </button>
        </div>
      </div>
    `;
  },

  // Application card
  applicationCard(application) {
    return `
      <div class="application-card" data-id="${application.id}">
        <div class="worker-info">
          <img src="${application.avatar || '/assets/images/default-avatar.png'}" 
               alt="${application.full_name}" class="avatar">
          <div>
            <h4>${application.full_name}</h4>
            <div class="rating">
              ${'★'.repeat(Math.floor(application.worker_rating || application.rating || 0))}
              ${'☆'.repeat(5 - Math.floor(application.worker_rating || application.rating || 0))}
              <span>(${application.worker_total_reviews || application.total_reviews || 0} reviews)</span>
            </div>
          </div>
        </div>
        <p class="cover-letter">${utils.truncate(application.cover_letter)}</p>
        <div class="application-details">
          <span>Proposed: ${utils.formatCurrency(application.proposed_price)}</span>
          <span>Estimated: ${application.estimated_days} days</span>
        </div>
        <div class="application-actions">
          <button onclick="viewWorkerProfile(${application.worker_id})" class="btn btn-secondary">
            View Profile
          </button>
          <button onclick="acceptApplication(${application.id})" class="btn btn-success">
            Accept
          </button>
          <button onclick="rejectApplication(${application.id})" class="btn btn-danger">
            Reject
          </button>
        </div>
      </div>
    `;
  },

  // Notification item
  notificationItem(notification) {
    const readClass = notification.is_read ? 'read' : 'unread';
    return `
      <div class="notification-item ${readClass}" data-id="${notification.id}">
        <div class="notification-icon">${this.getNotificationIcon(notification.type)}</div>
        <div class="notification-content">
          <h4>${notification.title}</h4>
          <p>${notification.content}</p>
          <span class="time">${utils.timeAgo(notification.created_at)}</span>
        </div>
      </div>
    `;
  },

  // Get notification icon
  getNotificationIcon(type) {
    const icons = {
      task_assigned: '📋',
      payment_received: '💰',
      new_message: '💬',
      new_application: '👤',
      task_completed: '✅',
      review_received: '⭐'
    };
    return icons[type] || '🔔';
  },

  // Empty state
  emptyState(message, icon = '📭') {
    return `
      <div class="empty-state">
        <div class="empty-icon">${icon}</div>
        <p>${message}</p>
      </div>
    `;
  },

  // Loading spinner
  loading() {
    return `
      <div class="loading-spinner">
        <div class="spinner"></div>
        <p>Loading...</p>
      </div>
    `;
  }
};