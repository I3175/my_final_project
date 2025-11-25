// public/assets/js/chat-worker.js – HOÀN CHỈNH CHO WORKER
const WORKER_SOCKET_BASE =
  (typeof window !== 'undefined' && window.API_SOCKET_BASE)
    ? window.API_SOCKET_BASE.replace(/\/+$/, '')
    : ((typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost:3000');
const WORKER_API_BASE =
  (typeof window !== 'undefined' && window.API_BASE_URL)
    ? window.API_BASE_URL.replace(/\/+$/, '')
    : ((typeof window !== 'undefined' && window.location?.protocol === 'file:') ? 'http://localhost:3000/api' : '/api');

const withWorkerApi = (path = '') => {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${WORKER_API_BASE}${suffix}`;
};

class ChatWorker {
  constructor() {
    this.socket = null;
    this.currentConversation = null;
    this.messages = [];
    this.conversationsCache = new Map();
    this.onlineUsers = new Set();
    this.isReady = false;
    this.readyCallbacks = [];
    this.lastConversations = [];
    this.detachPresence = null;
  }

  init() {
    const token = localStorage.getItem('token');
    if (!token) return;

    if (window.TaskMasterRealtime) {
      this.socket =
        window.TaskMasterRealtime.getSocket() ||
        window.TaskMasterRealtime.init();

      if (typeof window.TaskMasterRealtime.onUserStatus === 'function' && !this.detachPresence) {
        this.detachPresence = window.TaskMasterRealtime.onUserStatus(({ onlineUsers }) => {
          if (Array.isArray(onlineUsers)) {
            this.onlineUsers = new Set(onlineUsers.map((id) => parseInt(id, 10)));
            this.updateOnlineStatus();
            if (this.currentConversation) {
              this.updateHeader(this.currentConversation.otherUserId);
            }
          }
        });
      }
    }

    if (!this.socket && typeof io !== 'undefined') {
      this.socket = io(WORKER_SOCKET_BASE, { auth: { token } });
      if (window.TaskMasterRealtime) {
        window.TaskMasterRealtime.attachSocket(this.socket);
      }
    }

    if (!this.socket) return;

    this.setupEvents();
  }

  setupEvents() {
    this.socket.on('connected', (data) => {
      this.onlineUsers = new Set((data.onlineUsers || []).map((id) => parseInt(id)));
      this.updateOnlineStatus();
      this.loadConversations()
        .catch(() => {})
        .finally(() => {
          this.isReady = true;
          this.readyCallbacks.forEach((cb) => {
            try {
              cb();
            } catch (error) {
              console.error('[ChatWorker] ready callback failed', error);
            }
          });
          this.readyCallbacks = [];
        });
    });

    this.socket.on('new_message', (data) => {
      const msg = data.message;
      if (this.currentConversation && 
          msg.sender_id === this.currentConversation.otherUserId &&
          (msg.task_id || null) === (this.currentConversation.taskId || null)) {
        this.appendMessage(msg);
      }
      this.loadConversations();
    });

    this.socket.on('message_sent', (data) => {
      if (data.success) this.appendMessage(data.message);
    });

    this.socket.on('user_status', (data) => {
      const userId = parseInt(data.userId);
      if (data.isOnline) this.onlineUsers.add(userId);
      else this.onlineUsers.delete(userId);
      this.updateOnlineStatus();
    });

    this.socket.on('disconnect', () => {
      this.isReady = false;
    });
  }

  async loadConversations() {
    try {
      const res = await fetch(withWorkerApi('/chat/conversations'), {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const json = await res.json();
      if (json.success) {
        this.lastConversations = Array.isArray(json.data) ? json.data : [];
        this.displayConversationsList(this.lastConversations);
      }
    } catch (e) { console.error(e); }
  }

  displayConversationsList(list = []) {
    this.lastConversations = Array.isArray(list) ? list : [];
    const el = document.getElementById('conversationsList');
    if (!el) return;
    if (!this.lastConversations.length) {
      el.innerHTML = '<div class="empty-state"><p>No conversations yet</p></div>';
      return;
    }

    el.innerHTML = this.lastConversations.map(c => {
      const isCurrent = this.currentConversation && 
                       c.other_user_id === this.currentConversation.otherUserId &&
                       (c.task_id || null) === (this.currentConversation.taskId || null);

      return `
        <div class="conversation-item ${c.unread_count > 0 && !isCurrent ? 'unread' : ''}"
             data-user-id="${c.other_user_id}"
             onclick="workerChatApp.openConversation(${c.other_user_id}, ${c.task_id || 'null'})">
          <div class="avatar-container">
            <div class="conversation-avatar">${(c.other_user_name?.[0] || '?').toUpperCase()}</div>
            <span class="status-indicator ${this.onlineUsers.has(c.other_user_id) ? 'online' : 'offline'}"></span> 
          </div>
          <div class="conversation-info">
            <div class="conversation-name">
              <span>${c.other_user_name || 'User'}</span>
              <span class="conversation-time">${this.formatTime(c.last_message_time)}</span>
            </div>
            ${c.task_title ? `<p class="task-title">📋 ${c.task_title}</p>` : ''}
            <p class="conversation-preview">${c.last_message || 'No messages yet'}</p>
          </div>
          ${c.unread_count > 0 && !isCurrent ? `<span class="unread-badge">${c.unread_count}</span>` : ''}
        </div>
      `;
    }).join('');

    this.updateOnlineStatus();
  }

  openConversation(otherUserId, taskId = null) {
    const userId = parseInt(otherUserId);
    const key = `${userId}-${taskId || ''}`;

    this.currentConversation = { otherUserId: userId, taskId };

    const item = document.querySelector(`[data-user-id="${userId}"]`);
    if (item) {
      item.classList.remove('unread');
      const badge = item.querySelector('.unread-badge');
      if (badge) badge.remove();
    }

    this.socket.emit('mark_read', { senderId: userId });

    if (this.conversationsCache.has(key)) {
      this.messages = this.conversationsCache.get(key);
      this.renderMessages();
      this.updateHeader(userId);
      this.showChat();
      return;
    }

    this.messages = [];
    this.showChat();
    this.updateHeader(userId);

    const container = document.getElementById('messagesContainer');
    container.innerHTML = '<div style="text-align:center;color:#999;padding:60px;">Loading messages...</div>';

    this.socket.emit('load_conversation', { otherUserId: userId, taskId });

    this.socket.once('conversation_loaded', (data) => {
      this.messages = data.messages || [];
      this.conversationsCache.set(key, this.messages);
      this.renderMessages();
      container.scrollTop = container.scrollHeight;
    });
  }

  updateHeader(userId) {
    const item = document.querySelector(`[data-user-id="${userId}"] .conversation-name span`);
    const name = item ? item.textContent.trim() : 'User';
    document.getElementById('chatName').textContent = name;
    document.getElementById('chatAvatar').textContent = name.charAt(0).toUpperCase();
    document.getElementById('chatStatus').textContent = this.onlineUsers.has(userId) ? 'Online' : 'Offline';
  }

  showChat() {
    const empty = document.getElementById('emptyState');
    const active = document.getElementById('activeChat');
    if (empty) empty.hidden = true;
    if (active) active.hidden = false;
  }

  showEmptyState() {
    const empty = document.getElementById('emptyState');
    const active = document.getElementById('activeChat');
    if (empty) empty.hidden = false;
    if (active) active.hidden = true;
  }

  hydrateUI() {
    if (this.lastConversations.length) {
      this.displayConversationsList(this.lastConversations);
    } else {
      this.loadConversations();
    }

    if (this.currentConversation) {
      this.showChat();
      this.updateHeader(this.currentConversation.otherUserId);
      this.renderMessages();
    } else {
      this.showEmptyState();
    }
  }

  renderMessages() {
    const container = document.getElementById('messagesContainer');
    if (!container) return;

    if (!this.messages.length) {
      container.innerHTML = '<div style="text-align:center;color:#999;padding:60px;">No messages yet. Say hi! 👋</div>';
      return;
    }

    container.innerHTML = this.messages.map(m => {
      const me = this.getMyId();
      const sent = m.sender_id === me;
      const timeText = this.formatTime(m.created_at);
      return `
        <div class="message ${sent ? 'sent' : 'received'}">
          <div class="message-bubble">
            <div class="message-content">${this.escapeHtml(m.content)}</div>
            ${timeText ? `<div class="message-time">${timeText}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');

    container.scrollTop = container.scrollHeight;
  }

  appendMessage(msg) {
    this.messages.push(msg);
    const container = document.getElementById('messagesContainer');
    if (container) {
      container.insertAdjacentHTML('beforeend', `
        <div class="message ${msg.sender_id === this.getMyId() ? 'sent' : 'received'}">
          <div class="message-bubble">
            <div class="message-content">${this.escapeHtml(msg.content)}</div>
            <div class="message-time">${this.formatTime(msg.created_at)}</div>
          </div>
        </div>
      `);
      container.scrollTop = container.scrollHeight;
    }

    if (this.currentConversation) {
      const key = `${this.currentConversation.otherUserId}-${this.currentConversation.taskId || ''}`;
      this.conversationsCache.set(key, this.messages);
    }
  }

  getMyId() {
    try {
      return JSON.parse(atob(localStorage.getItem('token').split('.')[1])).userId;
    } catch {
      return null;
    }
  }

  sendMessage(content) {
    if (!content.trim() || !this.currentConversation) return;

    this.socket.emit('send_message', {
      receiver_id: this.currentConversation.otherUserId,
      content: content.trim(),
      task_id: this.currentConversation.taskId || null
    });
  }

  whenReady(callback) {
    if (typeof callback !== 'function') return;
    if (this.isReady) {
      callback();
    } else {
      this.readyCallbacks.push(callback);
    }
  }

  formatTime(t) {
    if (!t) return '';
    const d = new Date(t);
    const now = new Date();
    const diff = now - d;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return d.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
    return d.toLocaleDateString();
  }

  escapeHtml(t) {
    const div = document.createElement('div');
    div.textContent = t;
    return div.innerHTML;
  }

  updateOnlineStatus() {
    document.querySelectorAll('.status-indicator').forEach(el => {
      const uid = el.closest('[data-user-id]')?.dataset.userId;
      el.classList.toggle('online', uid && this.onlineUsers.has(parseInt(uid)));
      el.classList.toggle('offline', !el.classList.contains('online'));
    });
  }

  clearCache() {
    this.conversationsCache.clear();
    this.lastConversations = [];
    this.messages = [];
    this.currentConversation = null;
  }
}

const workerChatApp = new ChatWorker();
if (typeof window !== 'undefined') {
  window.workerChatApp = workerChatApp;
}

document.addEventListener('DOMContentLoaded', () => {
  if (localStorage.getItem('token')) workerChatApp.init();

  const input = document.getElementById('messageInput');
  const btn = document.getElementById('sendBtn');

  if (input && btn) {
    input.addEventListener('input', () => (btn.disabled = !input.value.trim()));
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        workerChatApp.sendMessage(input.value);
        input.value = '';
        btn.disabled = true;
      }
    });
    btn.addEventListener('click', () => {
      workerChatApp.sendMessage(input.value);
      input.value = '';
      btn.disabled = true;
    });
  }
});

// Xóa cache khi logout
const oldLogout = Auth.logout;
Auth.logout = function() {
  workerChatApp.clearCache();
  oldLogout.call(this);
};
