(() => {
  const viewSources = new Map();
  const viewCache = new Map();
  const navItems = new Map();
  let currentViewId = null;
  let currentParams = {};
  let currentCleanup = null;
  let currentRoot = null;
  let isNavigating = false;
  let userProfile = null;
  const SIDEBAR_STATE_KEY = 'workerSidebarCollapsed';
  const notificationCenter = {
    items: [],
    unread: 0,
    trigger: null,
    panel: null,
    badge: null,
    listHost: null,
    emptyState: null,
    markReadBtn: null,
    initialized: false
  };

  const WorkerViews = {
    registry: {},
    register(viewId, handlers) {
      this.registry[viewId] = handlers;
    }
  };

  window.WorkerViews = WorkerViews;

  const WorkerApp = {
    navigate: (viewId, params = {}, options = {}) => navigate(viewId, params, options),
    refresh: () => {
      if (currentViewId) {
        return navigate(currentViewId, currentParams, { replace: true, skipHistory: true, forceReload: true });
      }
    },
    getCurrentView: () => ({ view: currentViewId, params: { ...currentParams } }),
    getUser: () => ({ ...(userProfile || {}) }),
    getParams: () => ({ ...currentParams })
  };

  window.WorkerApp = WorkerApp;

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    if (!window.Auth) {
      console.error('[WorkerShell] Auth not available');
      return;
    }

    // Check authentication and role - this will redirect if not authorized
    if (!Auth.requireAuth(['worker'])) {
      // requireAuth will handle redirect, but we should stop execution immediately
      return;
    }

    const user = Auth.getUser();
    if (!user || user.type !== 'worker') {
      console.warn('[WorkerShell] User is not a worker, redirecting...');
      // Redirect based on user type
      if (user?.type === 'client') {
        window.location.href = '/client/index.html';
      } else if (user?.type === 'admin') {
        window.location.href = '/admin/index.html';
      } else {
        window.location.href = '/';
      }
      return;
    }

    userProfile = user;
    hydrateUserChip();
    collectViewSources();
    bindSidebar();
    bindViewLinks();
    bindSearchForm();
    setupNotificationCenter();
    bindRealtime();
    setupSidebarToggle();

    const { initialView, params } = resolveInitialState();
    navigate(initialView, params, { replace: true, skipHistory: true }).catch((error) => {
      console.error(error);
      renderErrorState(error);
    });

    window.addEventListener('popstate', handlePopState);
  }

  function setupSidebarToggle() {
    const shell = document.querySelector('.worker-shell');
    const toggle = document.querySelector('[data-sidebar-toggle]');
    if (!shell || !toggle) return;

    const readStoredState = () => localStorage.getItem(SIDEBAR_STATE_KEY) === '1';

    const applyState = (isCollapsed, { persist = true } = {}) => {
      const forcedCollapsed = window.innerWidth <= 1100 ? false : isCollapsed;
      shell.classList.toggle('sidebar-collapsed', forcedCollapsed);
      toggle.setAttribute('aria-expanded', (!forcedCollapsed).toString());
      toggle.setAttribute('aria-label', forcedCollapsed ? 'Mở rộng menu' : 'Thu gọn menu');

      if (persist && window.innerWidth > 1100) {
        try {
          localStorage.setItem(SIDEBAR_STATE_KEY, forcedCollapsed ? '1' : '0');
        } catch (error) {
          console.warn('[WorkerShell] Unable to persist sidebar state', error);
        }
      }
    };

    applyState(readStoredState(), { persist: false });

    toggle.addEventListener('click', () => {
      if (window.innerWidth <= 1100) return;
      const nextState = !shell.classList.contains('sidebar-collapsed');
      applyState(nextState);
      
      // Add visual feedback
      toggle.style.transform = 'scale(0.9)';
      setTimeout(() => {
        toggle.style.transform = '';
      }, 150);
    });

    // Keyboard support
    toggle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle.click();
      }
    });

    window.addEventListener('resize', () => {
      applyState(readStoredState(), { persist: false });
    });
  }

  function hydrateUserChip() {
    const nameEls = document.querySelectorAll('[data-user-name]');
    const roleEl = document.querySelector('[data-user-role]');
    const avatarEl = document.querySelector('[data-user-avatar]');

    const displayName = userProfile?.full_name || userProfile?.email || 'Worker';
    const initial = displayName?.[0]?.toUpperCase() || 'W';
    const roleLabel = userProfile?.title || 'Freelancer';

    nameEls.forEach((node) => (node.textContent = displayName));
    if (roleEl) roleEl.textContent = roleLabel;
    if (avatarEl) avatarEl.textContent = initial;
  }

  function collectViewSources() {
    document.querySelectorAll('[data-view-target]').forEach((node) => {
      const viewId = node.dataset.viewTarget;
      const src = node.dataset.src;
      if (viewId && src) {
        viewSources.set(viewId, src);
        navItems.set(viewId, node);
      }
    });

    document.querySelectorAll('[data-view-config]').forEach((node) => {
      const viewId = node.dataset.view;
      const src = node.dataset.src;
      if (viewId && src) {
        viewSources.set(viewId, src);
      }
    });
  }

  function bindSidebar() {
    navItems.forEach((node, viewId) => {
      node.addEventListener('click', (event) => {
        event.preventDefault();
        navigate(viewId);
      });
    });

    const logoutBtn = document.querySelector('[data-action="logout"]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => Auth.logout());
    }
  }

  function bindViewLinks() {
    document.body.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-view-link]');
      if (!trigger) return;
      event.preventDefault();
      const viewId = trigger.dataset.viewLink;
      if (!viewId) return;

      const params = {};
      const datasetParams = trigger.dataset.params;
      if (datasetParams) {
        try {
          Object.assign(params, JSON.parse(datasetParams));
        } catch {
          datasetParams.split('&').forEach((pair) => {
            const [key, value] = pair.split('=');
            if (key) params[key] = value;
          });
        }
      }

      Array.from(trigger.attributes).forEach((attr) => {
        if (attr.name.startsWith('data-param-')) {
          const key = attr.name.replace('data-param-', '');
          params[key] = attr.value;
        }
      });

      navigate(viewId, params);
    });
  }

  function bindSearchForm() {
    const searchInput = document.querySelector('[data-shell-search]');
    if (!searchInput) return;

    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (searchInput.value.trim()) {
          utils?.toast?.(`Tính năng tìm kiếm "${searchInput.value.trim()}" đang được phát triển`, 'info');
        }
      }
    });
  }

  function bindRealtime() {
    const realtime = window.TaskMasterRealtime;
    if (!realtime || typeof realtime.init !== 'function') {
      return;
    }

    const socket = realtime.init();
    
    // Listen for root notifications from admin
    if (socket && typeof realtime.onRootNotification === 'function') {
      realtime.onRootNotification((payload) => {
        handleRealtimeNotification(payload);
        if (currentViewId === 'dashboard') {
          WorkerApp.refresh();
        }
      });
    }
    
    // Listen for worker-specific notifications
    if (socket && typeof realtime.onNotification === 'function') {
      realtime.onNotification((payload = {}) => {
        if (payload?.type === 'task_update' && currentViewId === 'tasks-my') {
          WorkerApp.refresh();
        }
        handleRealtimeNotification(payload);
      });
    }
  }

  function setupNotificationCenter() {
    if (notificationCenter.initialized) return;

    const trigger = document.querySelector('[data-action="toggle-notify"]');
    const panel = document.querySelector('[data-notify-panel]');
    if (!trigger || !panel) return;

    notificationCenter.trigger = trigger;
    notificationCenter.panel = panel;
    notificationCenter.badge = document.querySelector('[data-notify-count]');
    notificationCenter.listHost = panel.querySelector('[data-notify-list]');
    notificationCenter.emptyState = panel.querySelector('[data-notify-empty]');
    notificationCenter.markReadBtn = panel.querySelector('[data-action="mark-notify-read"]');
    notificationCenter.initialized = true;

    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleNotificationPanel();
    });

    panel.addEventListener('click', (event) => {
      event.stopPropagation();
    });

    document.addEventListener('click', handleOutsideNotificationClick);
    notificationCenter.markReadBtn?.addEventListener('click', (event) => {
      event.preventDefault();
      markNotificationsRead();
    });

    loadNotifications();
    renderNotifications();
  }

  async function loadNotifications() {
    if (!window.api) return;
    
    try {
      const [userResponse, rootResponse] = await Promise.all([
        api.get('/worker/notifications?limit=20').catch(() => null),
        api.get('/worker/notifications/root?limit=5').catch(() => null)
      ]);

      const userItems = userResponse?.success
        ? (userResponse.data?.notifications || []).map((item) => ({
            id: item.id,
            title: item.title,
            message: item.content,
            severity: 'info',
            link: item.link || null,
            createdAt: item.created_at,
            read: item.is_read
          }))
        : [];

      const rootItems = rootResponse?.success
        ? (rootResponse.data || []).map((item) => ({
            id: item.id,
            title: item.title,
            message: item.message || item.content,
            severity: item.severity || 'info',
            link: item.link || null,
            createdAt: item.createdAt || item.created_at,
            read: false
          }))
        : [];

      notificationCenter.items = [...userItems, ...rootItems]
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 25);

      notificationCenter.unread = userResponse?.data?.unread_count || 0;
      updateNotificationBadge();
      renderNotifications();
    } catch (error) {
      console.error('Failed to load notifications', error);
    }
  }

  function handleOutsideNotificationClick(event) {
    if (!notificationCenter.panel || !notificationCenter.trigger) return;
    const { panel, trigger } = notificationCenter;
    if (panel.contains(event.target) || trigger.contains(event.target)) return;
    toggleNotificationPanel(false);
  }

  function toggleNotificationPanel(forceState) {
    if (!notificationCenter.panel || !notificationCenter.trigger) return;
    const isVisible = notificationCenter.panel.classList.contains('visible');
    const shouldShow = typeof forceState === 'boolean' ? forceState : !isVisible;

    notificationCenter.panel.classList.toggle('visible', shouldShow);
    notificationCenter.trigger.setAttribute('aria-expanded', shouldShow.toString());

    if (shouldShow) {
      markNotificationsRead();
    }
  }

  function handleRealtimeNotification(payload = {}) {
    if (!notificationCenter.initialized) return;

    const isPanelOpen = notificationCenter.panel?.classList.contains('visible');
    const entry = {
      id: payload.id || `rt-${Date.now()}`,
      title: payload.title || 'Thông báo mới',
      message: payload.message || payload.content || 'Bạn có thông báo mới',
      severity: payload.severity || 'info',
      link: payload.link || null,
      createdAt: payload.created_at || new Date().toISOString(),
      read: Boolean(isPanelOpen)
    };

    notificationCenter.items = [entry, ...notificationCenter.items].slice(0, 20);

    if (!entry.read) {
      notificationCenter.unread += 1;
      updateNotificationBadge();
    }

    renderNotifications();
  }

  async function markNotificationsRead() {
    if (!notificationCenter.items.length) return;
    try {
      await api.post('/worker/notifications/read-all');
      notificationCenter.items = notificationCenter.items.map((item) => ({ ...item, read: true }));
      notificationCenter.unread = 0;
      updateNotificationBadge();
      renderNotifications();
    } catch (error) {
      console.error('Failed to mark notifications as read', error);
    }
  }

  function updateNotificationBadge() {
    if (!notificationCenter.badge) return;
    if (notificationCenter.unread > 0) {
      notificationCenter.badge.hidden = false;
      notificationCenter.badge.textContent = notificationCenter.unread > 9 ? '9+' : notificationCenter.unread;
    } else {
      notificationCenter.badge.hidden = true;
      notificationCenter.badge.textContent = '0';
    }
  }

  function renderNotifications() {
    if (!notificationCenter.listHost || !notificationCenter.emptyState) return;

    if (!notificationCenter.items.length) {
      notificationCenter.emptyState.hidden = false;
      notificationCenter.listHost.innerHTML = '';
      return;
    }

    notificationCenter.emptyState.hidden = true;
    notificationCenter.listHost.innerHTML = notificationCenter.items
      .map((item) => renderNotificationItem(item))
      .join('');
  }

  function renderNotificationItem(item) {
    const dateText = item.createdAt
      ? new Date(item.createdAt).toLocaleString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit'
        })
      : '';

    return `
      <article class="notify-item ${item.severity} ${item.read ? '' : 'unread'}">
        <div>
          <p class="notify-title">${item.title}</p>
          <p class="notify-message">${item.message}</p>
          <small class="notify-meta">${dateText}</small>
        </div>
        ${
          item.link
            ? `<a href="${item.link}" class="notify-link">Xem</a>`
            : ''
        }
      </article>
    `;
  }

  function resolveInitialState() {
    const params = new URLSearchParams(window.location.search);
    let initialView = params.get('view') || 'dashboard';
    const parsedParams = {};

    params.forEach((value, key) => {
      if (key === 'view') return;
      parsedParams[key] = value;
    });

    if (!viewSources.has(initialView)) {
      initialView = 'dashboard';
    }

    return { initialView, params: parsedParams };
  }

  async function navigate(viewId, params = {}, options = {}) {
    if (!viewSources.has(viewId)) {
      console.warn(`View "${viewId}" chưa được đăng ký`);
      return;
    }

    if (isNavigating) return;
    isNavigating = true;
    showLoader(true);

    try {
      if (currentCleanup) {
        await currentCleanup();
        currentCleanup = null;
      }

      const asset = await loadViewAsset(viewId, options.forceReload);
      if (!asset.scriptsLoaded) {
        await executeScripts(asset);
        asset.scriptsLoaded = true;
      }

      const fragment = asset.template.content.cloneNode(true);
      const root = fragment.querySelector('[data-view]');

      const container = document.getElementById('viewContainer');
      if (!container) throw new Error('Thiếu view container');
      container.innerHTML = '';
      if (root) {
        container.appendChild(root);
        currentRoot = root;
      }

      await mountView(viewId, params);
      updateNavState(viewId);
      syncHistory(viewId, params, options);

      currentViewId = viewId;
      currentParams = { ...params };
    } catch (error) {
      console.error(error);
      renderErrorState(error);
    } finally {
      isNavigating = false;
      showLoader(false);
    }
  }

  async function loadViewAsset(viewId, forceReload = false) {
    if (!forceReload && viewCache.has(viewId)) {
      return viewCache.get(viewId);
    }

    const src = viewSources.get(viewId);
    const response = await fetch(src, { credentials: 'same-origin' });
    if (!response.ok) {
      throw new Error(`Không thể tải view "${viewId}"`);
    }

    const html = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const viewNode = doc.querySelector('[data-view]');

    if (!viewNode) {
      throw new Error(`View "${viewId}" thiếu data-view root`);
    }

    const template = document.createElement('template');
    template.innerHTML = viewNode.outerHTML;

    const scripts = Array.from(doc.querySelectorAll('script')).map((script) => ({
      src: script.src,
      content: script.src ? null : script.textContent,
      type: script.type || null
    }));

    const asset = { template, scripts, scriptsLoaded: false };
    viewCache.set(viewId, asset);
    return asset;
  }

  function executeScripts(asset) {
    return asset.scripts.reduce((chain, script) => chain.then(() => runScript(script)), Promise.resolve());
  }

  function runScript({ src, content, type }) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      if (type) el.type = type;

      if (src) {
        el.src = src;
        el.onload = () => {
          el.remove();
          resolve();
        };
        el.onerror = reject;
        document.body.appendChild(el);
      } else if (content) {
        el.textContent = content;
        document.body.appendChild(el);
        el.remove();
        resolve();
      } else {
        resolve();
      }
    });
  }

  async function mountView(viewId, params) {
    const hook = WorkerViews.registry[viewId];
    if (!hook || typeof hook.mount !== 'function') return;

    const cleanup = await hook.mount({
      root: currentRoot,
      params: { ...params },
      app: WorkerApp,
      user: userProfile
    });

    currentCleanup = typeof cleanup === 'function' ? cleanup : null;
  }

  function updateNavState(viewId) {
    navItems.forEach((node, key) => {
      node.classList.toggle('active', key === viewId);
    });
  }

  function syncHistory(viewId, params, options = {}) {
    if (options.skipHistory) return;
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('view', viewId);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, value);
      }
    });

    const state = { view: viewId, params };
    if (options.replace) {
      window.history.replaceState(state, '', url);
    } else {
      window.history.pushState(state, '', url);
    }
  }

  function handlePopState(event) {
    const view = event.state?.view || 'dashboard';
    const params = event.state?.params || {};
    navigate(view, params, { replace: true, skipHistory: true });
  }

  function renderErrorState(error) {
    const container = document.getElementById('viewContainer');
    if (!container) return;
    container.innerHTML = `
      <section class="worker-card" data-view="error">
        <div style="text-align:center;">
          <h3>Không thể tải nội dung</h3>
          <p style="color:var(--worker-shell-muted);">${error?.message || 'Đã có lỗi xảy ra'}</p>
          <button class="worker-btn primary" onclick="WorkerApp.navigate('dashboard')">Về dashboard</button>
        </div>
      </section>
    `;
  }

  function showLoader(isVisible) {
    const overlay = document.querySelector('.view-loading-overlay');
    if (!overlay) return;
    overlay.classList.toggle('visible', isVisible);
  }
})();

