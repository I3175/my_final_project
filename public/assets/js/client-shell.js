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
  const SIDEBAR_STATE_KEY = 'clientSidebarCollapsed';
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

  const ClientViews = {
    registry: {},
    register(viewId, handlers) {
      this.registry[viewId] = handlers;
    }
  };

  window.ClientViews = ClientViews;

  const ClientApp = {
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

  window.ClientApp = ClientApp;

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    if (!window.Auth || !Auth.requireAuth(['client'])) {
      return;
    }

    userProfile = Auth.getUser();
    hydrateUserChip();
    collectViewSources();
    bindSidebar();
    bindViewLinks();
    bindSearchForm();
    setupNotificationCenter();
    bindRealtime();
    setupSidebarToggle();
    setupMobileMenu();

    const { initialView, params } = resolveInitialState();
    navigate(initialView, params, { replace: true, skipHistory: true }).catch((error) => {
      console.error(error);
      renderErrorState(error);
    });

    window.addEventListener('popstate', handlePopState);
  }

  function setupSidebarToggle() {
    const shell = document.querySelector('.client-shell');
    const toggle = document.querySelector('[data-sidebar-toggle]');
    if (!shell || !toggle) return;

    const readStoredState = () => localStorage.getItem(SIDEBAR_STATE_KEY) === '1';

    const applyState = (isCollapsed, { persist = true } = {}) => {
      const forcedCollapsed = window.innerWidth <= 1024 ? false : isCollapsed;
      shell.classList.toggle('sidebar-collapsed', forcedCollapsed);
      toggle.setAttribute('aria-expanded', (!forcedCollapsed).toString());
      toggle.setAttribute('aria-label', forcedCollapsed ? 'Mở rộng menu' : 'Thu gọn menu');

      if (persist && window.innerWidth > 1024) {
        try {
          localStorage.setItem(SIDEBAR_STATE_KEY, forcedCollapsed ? '1' : '0');
        } catch (error) {
          console.warn('[ClientShell] Unable to persist sidebar state', error);
        }
      }
    };

    applyState(readStoredState(), { persist: false });

    toggle.addEventListener('click', () => {
      if (window.innerWidth <= 1024) return;
      const nextState = !shell.classList.contains('sidebar-collapsed');
      applyState(nextState);
    });

    window.addEventListener('resize', () => {
      applyState(readStoredState(), { persist: false });
      // Close mobile menu on resize to desktop
      if (window.innerWidth > 1024) {
        shell.classList.remove('sidebar-open');
      }
    });
  }

  function setupMobileMenu() {
    const shell = document.querySelector('.client-shell');
    if (!shell) return;

    // Create mobile menu toggle button
    const mobileToggle = document.createElement('button');
    mobileToggle.className = 'mobile-menu-toggle';
    mobileToggle.setAttribute('aria-label', 'Mở menu');
    mobileToggle.innerHTML = '☰';
    document.body.appendChild(mobileToggle);

    // Create sidebar overlay
    const overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    document.body.appendChild(overlay);

    // Toggle sidebar on mobile
    const toggleMobileMenu = () => {
      shell.classList.toggle('sidebar-open');
      const isOpen = shell.classList.contains('sidebar-open');
      mobileToggle.setAttribute('aria-label', isOpen ? 'Đóng menu' : 'Mở menu');
      mobileToggle.innerHTML = isOpen ? '✕' : '☰';
    };

    mobileToggle.addEventListener('click', toggleMobileMenu);
    overlay.addEventListener('click', () => {
      if (shell.classList.contains('sidebar-open')) {
        toggleMobileMenu();
      }
    });

    // Close sidebar when clicking on a link (mobile)
    navItems.forEach((node) => {
      node.addEventListener('click', () => {
        if (window.innerWidth <= 1024 && shell.classList.contains('sidebar-open')) {
          toggleMobileMenu();
        }
      });
    });

    // Close sidebar on logout (mobile)
    const logoutBtn = document.querySelector('[data-action="logout"]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        if (window.innerWidth <= 1024 && shell.classList.contains('sidebar-open')) {
          toggleMobileMenu();
        }
      });
    }
  }

  function hydrateUserChip() {
    const nameEl = document.querySelector('[data-user-name]');
    const roleEl = document.querySelector('[data-user-role]');
    const avatarEl = document.querySelector('[data-user-avatar]');

    const displayName = userProfile?.full_name || userProfile?.email || 'Client';
    const initial = displayName?.[0]?.toUpperCase() || 'C';

    if (nameEl) nameEl.textContent = displayName;
    if (roleEl) roleEl.textContent = 'Client Workspace';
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
          utils?.toast?.(`Searching "${searchInput.value.trim()}" coming soon`, 'info');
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
    if (socket && typeof realtime.onRootNotification === 'function') {
      realtime.onRootNotification((payload) => {
        handleRealtimeNotification(payload);
        if (currentViewId === 'dashboard') {
          ClientApp.refresh();
        }
      });
    }

    if (socket && typeof realtime.onNotification === 'function') {
      realtime.onNotification((payload) => {
        handleRealtimeNotification(payload);
      });
    }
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
      console.warn(`View "${viewId}" is not registered`);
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
      if (!container) throw new Error('View container missing');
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
      throw new Error(`Unable to load view "${viewId}"`);
    }

    const html = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const viewNode = doc.querySelector('[data-view]');

    if (!viewNode) {
      throw new Error(`View "${viewId}" is missing data-view root`);
    }

    const template = document.createElement('template');
    template.innerHTML = viewNode.outerHTML;

    const scripts = Array.from(doc.querySelectorAll('script')).map((script) => ({
      src: script.src,
      content: script.src ? null : script.textContent,
      type: script.type || null
    }));

    const asset = {
      template,
      scripts,
      scriptsLoaded: false
    };

    viewCache.set(viewId, asset);
    return asset;
  }

  function executeScripts(asset) {
    return asset.scripts.reduce((promise, script) => {
      return promise.then(() => runScript(script));
    }, Promise.resolve());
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
    const hook = ClientViews.registry[viewId];
    if (!hook || typeof hook.mount !== 'function') return;

    const cleanup = await hook.mount({
      root: currentRoot,
      params: { ...params },
      app: ClientApp,
      user: userProfile
    });

    if (typeof cleanup === 'function') {
      currentCleanup = cleanup;
    } else {
      currentCleanup = null;
    }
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

  async function loadNotifications() {
    if (!window.api) return;
    
    try {
      const response = await api.get('/client/notifications?limit=20');
      if (response.success && response.data) {
        const notifications = response.data.notifications || [];
        notificationCenter.items = notifications.map((item) => ({
          id: item.id,
          title: item.title,
          message: item.content,
          severity: 'info',
          link: item.link || null,
          createdAt: item.created_at,
          read: item.is_read || false
        }));
        
        // Use unread count from server
        notificationCenter.unread = response.data.unread_count || 0;
        updateNotificationBadge();
        renderNotifications();
      }
    } catch (error) {
      console.error('Failed to load notifications', error);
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

    // Don't mark as read when opening panel - only when clicking on notification or button
    if (shouldShow) {
      loadNotifications();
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
      // Mark all as read on server
      if (window.api) {
        await api.post('/client/notifications/read-all');
      }
      
      notificationCenter.items = notificationCenter.items.map((item) => ({ ...item, read: true }));
      notificationCenter.unread = 0;
      updateNotificationBadge();
      renderNotifications();
    } catch (error) {
      console.error('Failed to mark notifications as read', error);
    }
  }

  async function markNotificationAsRead(notificationId) {
    try {
      if (window.api) {
        await api.post(`/client/notifications/${notificationId}/read`);
      }
      
      // Update local state
      const item = notificationCenter.items.find(n => n.id === notificationId);
      if (item && !item.read) {
        item.read = true;
        notificationCenter.unread = Math.max(0, notificationCenter.unread - 1);
        updateNotificationBadge();
        renderNotifications();
      }
    } catch (error) {
      console.error('Failed to mark notification as read', error);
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

    const handleClick = (e) => {
      e.preventDefault();
      // Mark as read when clicking on notification
      if (!item.read) {
        markNotificationAsRead(item.id);
      }
      
      // Navigate if link exists
      if (item.link) {
        // Handle internal navigation
        if (item.link.startsWith('/client/')) {
          const path = item.link.replace('/client/', '');
          if (window.ClientApp && window.ClientApp.navigate) {
            // Extract view from path (e.g., /client/tasks/123 -> tasks-detail with id=123)
            if (path.startsWith('tasks/')) {
              const taskId = path.split('/')[1];
              ClientApp.navigate('tasks-detail', { id: taskId });
            } else {
              ClientApp.navigate(path);
            }
          }
        } else {
          window.location.href = item.link;
        }
      }
    };

    return `
      <article class="notify-item ${item.severity} ${item.read ? '' : 'unread'}" data-notification-id="${item.id}" style="cursor:pointer;">
        <div onclick="window.handleNotificationClick(${item.id}, ${item.read ? 'true' : 'false'}, '${item.link || ''}')">
          <p class="notify-title">${item.title}</p>
          <p class="notify-message">${item.message}</p>
          <small class="notify-meta">${dateText}</small>
        </div>
        ${
          item.link
            ? `<a href="#" onclick="event.preventDefault(); window.handleNotificationClick(${item.id}, ${item.read ? 'true' : 'false'}, '${item.link}'); return false;" class="notify-link">Xem</a>`
            : ''
        }
      </article>
    `;
  }

  // Expose handler globally for onclick
  window.handleNotificationClick = function(notificationId, isRead, link) {
    // Mark as read if not already read
    if (!isRead) {
      markNotificationAsRead(notificationId);
    }
    
    // Navigate if link exists
    if (link) {
      if (link.startsWith('/client/')) {
        const path = link.replace('/client/', '');
        if (window.ClientApp && window.ClientApp.navigate) {
          if (path.startsWith('tasks/')) {
            const taskId = path.split('/')[1];
            ClientApp.navigate('tasks-detail', { id: taskId });
          } else {
            ClientApp.navigate(path);
          }
        }
      } else {
        window.location.href = link;
      }
    }
    
    // Close panel
    toggleNotificationPanel(false);
  };

  function renderErrorState(error) {
    const container = document.getElementById('viewContainer');
    if (!container) return;
    container.innerHTML = `
      <section class="view-surface">
        <div class="tm-card" style="text-align:center;">
          <h3>Unable to load view</h3>
          <p style="color:var(--client-muted);">${error?.message || 'Unexpected error'}</p>
          <button class="tm-btn primary" onclick="ClientApp.navigate('dashboard')">Return to dashboard</button>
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

