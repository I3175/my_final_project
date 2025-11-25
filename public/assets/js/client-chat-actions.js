// public/assets/js/client-chat-actions.js
(() => {
  const INTENT_KEY = 'clientChatIntent';
  const INTENT_TTL = 5 * 60 * 1000; // 5 minutes

  const hasAuth = () => {
    if (typeof Auth !== 'undefined' && typeof Auth.isAuthenticated === 'function') {
      return Auth.isAuthenticated();
    }
    return !!localStorage.getItem('token');
  };

  const toInt = (value) => {
    const parsed = parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const storeIntent = (intent) => {
    if (!intent || !intent.recipientId) return;
    localStorage.setItem(
      INTENT_KEY,
      JSON.stringify({
        ...intent,
        timestamp: Date.now()
      })
    );
  };

  const consumeIntent = () => {
    const raw = localStorage.getItem(INTENT_KEY);
    if (!raw) return null;
    localStorage.removeItem(INTENT_KEY);
    try {
      const intent = JSON.parse(raw);
      if (!intent?.recipientId) return null;
      if (intent.timestamp && Date.now() - intent.timestamp > INTENT_TTL) {
        return null;
      }
      return intent;
    } catch {
      return null;
    }
  };

  const ensureConversation = async (recipientId, taskId) => {
    if (!window.api) {
      throw new Error('API_NOT_AVAILABLE');
    }

    try {
      await api.post('/chat/conversations', {
        recipient_id: recipientId,
        task_id: taskId ?? null
      });
    } catch (error) {
      console.warn('[ClientChatActions] Failed to ensure conversation', error);
      throw error;
    }
  };

  const openChat = async ({ recipientId, taskId }) => {
    const parsedRecipient = toInt(recipientId);
    const parsedTask = taskId !== undefined && taskId !== null && taskId !== ''
      ? toInt(taskId)
      : null;

    if (!parsedRecipient) return;

    if (!hasAuth()) {
      alert('Vui lòng đăng nhập để nhắn tin.');
      return;
    }

    await ensureConversation(parsedRecipient, parsedTask);
    storeIntent({ recipientId: parsedRecipient, taskId: parsedTask });

    const params = {};
    params.chatIntent = Date.now();
    params.recipientId = parsedRecipient;
    if (parsedTask !== null) params.taskId = parsedTask;

    if (window.ClientApp && typeof ClientApp.navigate === 'function') {
      ClientApp.navigate('messages', params);
    } else {
      const search = new URLSearchParams({ view: 'messages' });
      search.set('recipientId', parsedRecipient);
      if (parsedTask !== null) search.set('taskId', parsedTask);
      window.location.href = `/client/index.html?${search.toString()}`;
    }
  };

  const createButton = ({ recipientId, taskId = null, recipientName, label, className = 'tm-btn ghost' }) => {
    if (!recipientId) return null;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label || `Nhắn ${recipientName || 'tin'}`;
    button.addEventListener('click', () => openChat({ recipientId, taskId }));
    return button;
  };

  window.ClientChatActions = {
    openChat,
    createButton,
    consumeIntent,
    storeIntent
  };
})();

