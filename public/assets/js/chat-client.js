// public/assets/js/chat-client.js – DÀNH RIÊNG CHO CLIENT
const CLIENT_SOCKET_BASE =
  (typeof window !== 'undefined' && window.API_SOCKET_BASE)
    ? window.API_SOCKET_BASE.replace(/\/+$/, '')
    : ((typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost:3000');
const CLIENT_API_BASE =
  (typeof window !== 'undefined' && window.API_BASE_URL)
    ? window.API_BASE_URL.replace(/\/+$/, '')
    : ((typeof window !== 'undefined' && window.location?.protocol === 'file:') ? 'http://localhost:3000/api' : '/api');

const withClientApi = (path = '') => {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${CLIENT_API_BASE}${suffix}`;
};

class ChatClient {
  constructor() {
    this.socket = null;
    this.currentConversation = null;
    this.conversationsCache = new Map();
    this.onlineUsers = new Set();
    this.isReady = false;
    this.readyCallbacks = [];
    this.messages = [];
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
      this.socket = io(CLIENT_SOCKET_BASE, { auth: { token } });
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
              console.error('[ChatClient] ready callback failed', error);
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

    this.socket.on('user_typing', (data) => {
      if (this.currentConversation && 
          parseInt(data.userId) === this.currentConversation.otherUserId) {
        this.showTypingIndicator(data.isTyping);
      }
    });

    this.socket.on('disconnect', () => {
      this.isReady = false;
    });
  }

  async loadConversations() {
    try {
      const res = await fetch(withClientApi('/chat/conversations'), {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const json = await res.json();
      if (json.success) {
        this.lastConversations = Array.isArray(json.data) ? json.data : [];
        this.displayConversationsList(this.lastConversations);
      }
    } catch (error) {
      console.error(error);
    }
  }

  displayConversationsList(list = []) {
    this.lastConversations = Array.isArray(list) ? list : [];
    const el = document.getElementById('conversationsList');
    if (!el) return;
    if (!this.lastConversations.length) {
      el.innerHTML = `
        <div class="chat-empty-state">
          <div class="chat-empty-icon">💬</div>
          <p>Chưa có hội thoại</p>
        </div>
      `;
      return;
    }

    el.innerHTML = this.lastConversations.map((c) => {
      const isCurrent = this.currentConversation && 
                       c.other_user_id === this.currentConversation.otherUserId &&
                       (c.task_id || null) === (this.currentConversation.taskId || null);

      return `
        <div class="conversation-item ${c.unread_count > 0 && !isCurrent ? 'unread' : ''}"
             data-user-id="${c.other_user_id}"
             onclick="clientChatApp.openConversation(${c.other_user_id}, ${c.task_id || 'null'})">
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

    // Ẩn typing indicator khi mở conversation mới
    this.showTypingIndicator(false);

    this.currentConversation = { otherUserId: userId, taskId };

    // ẨN BADGE NGAY LẬP TỨC
    const item = document.querySelector(`[data-user-id="${userId}"]`);
    if (item) {
      item.classList.remove('unread');
      const badge = item.querySelector('.unread-badge');
      if (badge) badge.remove();
    }

    if (this.socket) {
      this.socket.emit('mark_read', { senderId: userId });
    }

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
    if (container) {
      container.innerHTML = '<div class="chat-empty-state"><p>Đang tải hội thoại...</p></div>';
    }

    if (this.socket) {
      this.socket.emit('load_conversation', { otherUserId: userId, taskId });
      this.socket.once('conversation_loaded', (data = {}) => {
        this.messages = data.messages || [];
        this.conversationsCache.set(key, this.messages);
        this.renderMessages();
        if (container) {
          container.scrollTop = container.scrollHeight;
        }
      });
    }
  }

  updateHeader(userId) {
    const item = document.querySelector(`[data-user-id="${userId}"] .conversation-name span`);
    const name = item ? item.textContent.trim() : 'User';
    const chatName = document.getElementById('chatName');
    const chatAvatar = document.getElementById('chatAvatar');
    const chatStatus = document.getElementById('chatStatus');

    if (chatName) chatName.textContent = name;
    if (chatAvatar) chatAvatar.textContent = name.charAt(0).toUpperCase();
    if (chatStatus) chatStatus.textContent = this.onlineUsers.has(userId) ? 'Online' : 'Offline';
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
      container.innerHTML = `
        <div class="chat-empty-state">
          <div class="chat-empty-icon">✉️</div>
          <p>Chưa có tin nhắn nào. Hãy gửi lời chào!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = this.messages.map((m) => {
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
    // Ẩn typing indicator khi có message mới
    this.showTypingIndicator(false);
    
    this.messages.push(msg);
    const container = document.getElementById('messagesContainer');
    if (container) {
      const timeText = this.formatTime(msg.created_at);
      container.insertAdjacentHTML('beforeend', `
        <div class="message ${msg.sender_id === this.getMyId() ? 'sent' : 'received'}">
          <div class="message-bubble">
            <div class="message-content">${this.escapeHtml(msg.content)}</div>
            ${timeText ? `<div class="message-time">${timeText}</div>` : ''}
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
    if (!content.trim() || !this.currentConversation || !this.socket) return;

    this.socket.emit('send_message', {
      receiver_id: this.currentConversation.otherUserId,
      content: content.trim(),
      task_id: this.currentConversation.taskId || null
    });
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

  showTypingIndicator(show) {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) {
      indicator.hidden = !show;
      if (show) {
        const container = document.getElementById('messagesContainer');
        if (container) container.scrollTop = container.scrollHeight;
      }
    }
  }

  handleTyping(recipientId, isTyping) {
    if (
      this.socket &&
      this.currentConversation &&
      this.currentConversation.otherUserId === parseInt(recipientId, 10)
    ) {
      this.socket.emit('typing', { recipientId, isTyping });
    }
  }

  whenReady(callback) {
    if (typeof callback !== 'function') return;
    if (this.isReady) {
      callback();
    } else {
      this.readyCallbacks.push(callback);
    }
  }
}

const clientChatApp = new ChatClient();
if (typeof window !== 'undefined') {
  window.clientChatApp = clientChatApp;
}

function bootstrapChatSockets() {
  if (localStorage.getItem('token')) {
    clientChatApp.init();
  }
}

function bindChatDom() {
  const input = document.getElementById('messageInput');
  const btn = document.getElementById('sendBtn');

  if (!input || !btn || input.dataset.bound === 'true') return;
  input.dataset.bound = 'true';
  btn.dataset.bound = 'true';

  let typingTimeout = null;
  let lastTypingTime = 0;

  input.addEventListener('input', () => {
    btn.disabled = !input.value.trim();

    if (clientChatApp.currentConversation) {
      const now = Date.now();
      if (now - lastTypingTime > 1000) {
        clientChatApp.handleTyping(clientChatApp.currentConversation.otherUserId, true);
        lastTypingTime = now;
      }

      if (typingTimeout) clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => {
        if (clientChatApp.currentConversation) {
          clientChatApp.handleTyping(clientChatApp.currentConversation.otherUserId, false);
        }
      }, 2000);
    }
  });

  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (clientChatApp.currentConversation && typingTimeout) {
        clearTimeout(typingTimeout);
        clientChatApp.handleTyping(clientChatApp.currentConversation.otherUserId, false);
      }
      clientChatApp.sendMessage(input.value);
      input.value = '';
      btn.disabled = true;
    }
  });

  btn.addEventListener('click', () => {
    if (clientChatApp.currentConversation && typingTimeout) {
      clearTimeout(typingTimeout);
      clientChatApp.handleTyping(clientChatApp.currentConversation.otherUserId, false);
    }
    clientChatApp.sendMessage(input.value);
    input.value = '';
    btn.disabled = true;
  });

  input.addEventListener('blur', () => {
    if (clientChatApp.currentConversation && typingTimeout) {
      clearTimeout(typingTimeout);
      clientChatApp.handleTyping(clientChatApp.currentConversation.otherUserId, false);
    }
  });
}

function initializeChatClient() {
  bootstrapChatSockets();
  bindChatDom();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeChatClient);
} else {
  initializeChatClient();
}

function mountClientChatView() {
  bindChatDom();
  clientChatApp.hydrateUI();
}

window.mountClientChat = mountClientChatView;

// Xóa cache khi logout
const oldLogout = Auth.logout;
Auth.logout = function() {
  clientChatApp.clearCache();
  oldLogout.call(this);
};
