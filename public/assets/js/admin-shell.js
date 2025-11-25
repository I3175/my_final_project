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
  const SIDEBAR_STATE_KEY = 'adminSidebarCollapsed';
  let sessionStartTime = null;
  let tokenExpiryTime = null;
  let sessionCheckInterval = null;
  let sessionWarningShown = false;

  const AdminViews = {
    registry: {},
    register(viewId, handlers) {
      this.registry[viewId] = handlers;
    }
  };

  window.AdminViews = AdminViews;

  const AdminApp = {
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

  window.AdminApp = AdminApp;

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    if (!window.Auth || !Auth.requireAuth(['admin'])) {
      return;
    }

    userProfile = Auth.getUser();
    hydrateUserInfo();
    initSession();
    collectViewSources();
    bindSidebar();
    bindViewLinks();
    setupSidebarToggle();
    bindRealtime();

    const { initialView, params } = resolveInitialState();
    navigate(initialView, params, { replace: true, skipHistory: true }).catch((error) => {
      console.error(error);
      renderErrorState(error);
    });

    window.addEventListener('popstate', handlePopState);
  }

  function setupSidebarToggle() {
    const shell = document.querySelector('.admin-shell');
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
          console.warn('[AdminShell] Unable to persist sidebar state', error);
        }
      }
    };

    applyState(readStoredState(), { persist: false });

    toggle.addEventListener('click', () => {
      if (window.innerWidth <= 1024) {
        shell.classList.toggle('sidebar-open');
        return;
      }
      const nextState = !shell.classList.contains('sidebar-collapsed');
      applyState(nextState);
    });

    window.addEventListener('resize', () => {
      applyState(readStoredState(), { persist: false });
    });
  }

  function hydrateUserInfo() {
    const nameEl = document.querySelector('[data-user-name]');
    const avatarEl = document.querySelector('[data-user-avatar]');

    const displayName = userProfile?.full_name || userProfile?.email || 'Admin';
    const initial = displayName?.[0]?.toUpperCase() || 'A';

    if (nameEl) nameEl.textContent = displayName;
    if (avatarEl) avatarEl.textContent = initial;
  }

  function decodeToken(token) {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      return JSON.parse(jsonPayload);
    } catch (e) {
      return null;
    }
  }

  function initSession() {
    const token = Auth.getToken();
    if (!token) return;

    const decoded = decodeToken(token);
    if (decoded && decoded.exp) {
      tokenExpiryTime = decoded.exp * 1000;
      sessionStartTime = decoded.iat ? decoded.iat * 1000 : Date.now();
    } else {
      tokenExpiryTime = Date.now() + (24 * 60 * 60 * 1000);
      sessionStartTime = Date.now();
    }

    updateSessionDisplay();
    startSessionMonitoring();
  }

  function updateSessionDisplay() {
    const sessionTimeEl = document.getElementById('sessionTime');
    const sessionExpiryEl = document.getElementById('sessionExpiry');
    const topbarStatus = document.getElementById('topbarSessionStatus');
    const statusText = document.getElementById('sessionStatusText');

    if (!sessionTimeEl || !sessionExpiryEl) return;

    const now = Date.now();
    const timeElapsed = now - sessionStartTime;
    const timeRemaining = tokenExpiryTime - now;

    const elapsedHours = Math.floor(timeElapsed / (1000 * 60 * 60));
    const elapsedMinutes = Math.floor((timeElapsed % (1000 * 60 * 60)) / (1000 * 60));
    sessionTimeEl.innerHTML = `<span class="session-indicator" id="sessionIndicator"></span>Active: ${elapsedHours}h ${elapsedMinutes}m`;

    if (timeRemaining <= 0) {
      sessionExpiryEl.textContent = 'Session expired';
      sessionExpiryEl.className = 'session-expired';
      sessionTimeEl.className = 'session-expired';
      if (topbarStatus) topbarStatus.className = 'session-status expired';
      if (statusText) statusText.textContent = 'Session Expired';
      handleSessionExpired();
      return;
    }

    const remainingHours = Math.floor(timeRemaining / (1000 * 60 * 60));
    const remainingMinutes = Math.floor((timeRemaining % (1000 * 60 * 60)) / (1000 * 60));

    if (timeRemaining < 60 * 60 * 1000) {
      sessionExpiryEl.textContent = `Expires in: ${remainingMinutes}m`;
      sessionExpiryEl.className = 'session-warning';
      sessionTimeEl.className = 'session-warning';
      const indicator = document.getElementById('sessionIndicator');
      if (indicator) indicator.className = 'session-indicator warning';
      if (topbarStatus) topbarStatus.className = 'session-status warning';
      if (statusText) statusText.textContent = `Expires in ${remainingMinutes}m`;

      if (!sessionWarningShown && timeRemaining < 30 * 60 * 1000) {
        showSessionWarning(timeRemaining);
        sessionWarningShown = true;
      }
    } else {
      sessionExpiryEl.textContent = `Expires in: ${remainingHours}h ${remainingMinutes}m`;
      sessionExpiryEl.className = '';
      sessionTimeEl.className = '';
      const indicator = document.getElementById('sessionIndicator');
      if (indicator) indicator.className = 'session-indicator';
      if (topbarStatus) topbarStatus.className = 'session-status active';
      if (statusText) statusText.textContent = `Session Active (${remainingHours}h left)`;
    }
  }

  function startSessionMonitoring() {
    sessionCheckInterval = setInterval(() => {
      updateSessionDisplay();
      checkTokenValidity();
    }, 60000);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        checkTokenValidity();
      }
    });
  }

  async function checkTokenValidity() {
    try {
      const API_URL = window.API_BASE_URL || 'http://localhost:3000/api';
      const token = Auth.getToken();
      const response = await fetch(`${API_URL}/admin/stats`, {
        method: 'HEAD',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.status === 401) {
        handleSessionExpired();
      }
    } catch (error) {
      console.error('Error checking token validity:', error);
    }
  }

  function handleSessionExpired() {
    if (sessionCheckInterval) {
      clearInterval(sessionCheckInterval);
    }
    const confirmed = confirm('Your session has expired. Please login again.');
    Auth.logout();
  }

  function showSessionWarning(timeRemaining) {
    const minutes = Math.floor(timeRemaining / (1000 * 60));
    const message = `Your session will expire in ${minutes} minutes. Please save your work.`;

    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #ffa502;
      color: white;
      padding: 16px 20px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      z-index: 10000;
      max-width: 300px;
      animation: slideIn 0.3s ease;
    `;
    notification.innerHTML = `
      <div style="font-weight:600;margin-bottom:4px;">⚠️ Session Warning</div>
      <div style="font-size:13px;">${message}</div>
    `;
    document.body.appendChild(notification);

    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => notification.remove(), 300);
    }, 5000);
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
      logoutBtn.addEventListener('click', () => {
        if (sessionCheckInterval) {
          clearInterval(sessionCheckInterval);
        }
        if (window.TaskMasterRealtime && window.TaskMasterRealtime.socket) {
          window.TaskMasterRealtime.socket.disconnect();
          window.TaskMasterRealtime.socket = null;
        }
        Auth.logout();
      });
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

  function bindRealtime() {
    const realtime = window.TaskMasterRealtime;
    if (!realtime || typeof realtime.init !== 'function') {
      return;
    }

    const socket = realtime.init();
    if (socket && typeof realtime.onRootNotification === 'function') {
      realtime.onRootNotification((payload) => {
        if (currentViewId === 'dashboard') {
          AdminApp.refresh();
        }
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
    const hook = AdminViews.registry[viewId];
    if (!hook || typeof hook.mount !== 'function') return;

    const cleanup = await hook.mount({
      root: currentRoot,
      params: { ...params },
      app: AdminApp,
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

  function renderErrorState(error) {
    const container = document.getElementById('viewContainer');
    if (!container) return;
    container.innerHTML = `
      <section class="view-surface">
        <div style="background:white;padding:40px;border-radius:12px;text-align:center;">
          <h3>Unable to load view</h3>
          <p style="color:#94a3b8;margin:16px 0;">${error?.message || 'Unexpected error'}</p>
          <button onclick="AdminApp.navigate('dashboard')" style="padding:10px 20px;background:#667eea;color:white;border:none;border-radius:8px;cursor:pointer;">Return to dashboard</button>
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

