// api.js
const DEFAULT_API_PORT = 3000;

function resolveApiOrigin() {
  if (typeof window === 'undefined' || !window.location) {
    return `http://localhost:${DEFAULT_API_PORT}`;
  }

  const isFileProtocol = window.location.protocol === 'file:';
  const protocol = window.__TM_API_PROTOCOL || (isFileProtocol ? 'http:' : window.location.protocol || 'http:');
  const hostname = window.__TM_API_HOST || (window.location.hostname || 'localhost');
  const inferredPort =
    window.__TM_API_PORT ??
    (isFileProtocol
      ? DEFAULT_API_PORT
      : window.location.port || (protocol === 'https:' ? 443 : DEFAULT_API_PORT));

  return `${protocol}//${hostname}${inferredPort ? `:${inferredPort}` : ''}`;
}

function normalizePath(path = '/api') {
  if (!path) return '/api';
  return path.startsWith('/') ? path : `/${path}`;
}

const API_BASE_ORIGIN =
  (typeof window !== 'undefined' && (window.API_BASE_ORIGIN || window.__TM_API_ORIGIN)) || resolveApiOrigin();
const API_BASE_URL =
  (typeof window !== 'undefined' && window.__TM_API_BASE_URL) ||
  `${API_BASE_ORIGIN.replace(/\/+$/, '')}${normalizePath(typeof window !== 'undefined' ? window.__TM_API_PATH : '/api')}`;
const API_SOCKET_BASE =
  (typeof window !== 'undefined' && (window.__TM_SOCKET_BASE || window.API_SOCKET_BASE)) ||
  API_BASE_ORIGIN.replace(/\/+$/, '');

if (typeof window !== 'undefined') {
  window.API_BASE_ORIGIN = API_BASE_ORIGIN;
  window.API_BASE_URL = API_BASE_URL;
  window.API_SOCKET_BASE = API_SOCKET_BASE;
}

function summarizePayload(data) {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) {
    return `Array(${data.length})`;
  }

  const summary = {};
  Object.keys(data).forEach(key => {
    const value = data[key];

    if (Array.isArray(value)) {
      summary[key] = `Array(${value.length})`;
    } else if (typeof value === 'string') {
      summary[key] = value.length > 80 ? `${value.slice(0, 80)}… (${value.length} chars)` : value;
    } else if (value && typeof value === 'object') {
      summary[key] = '[object]';
    } else {
      summary[key] = value;
    }
  });
  return summary;
}

const api = {
  /**
   * Get auth token
   */
  getToken() {
    return localStorage.getItem('token');
  },

  /**
   * Get auth headers
   */
  getHeaders() {
    const headers = {
      'Content-Type': 'application/json'
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  },

  /**
   * Handle API response
   */
  async handleResponse(response) {
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `HTTP ${response.status}`);
    }

    return response.json();
  },

  async request(method, endpoint, data) {
    const url = `${API_BASE_URL}${endpoint}`;
    const options = {
      method,
      headers: this.getHeaders()
    };

    if (data !== undefined) {
      options.body = JSON.stringify(data);
    }

    const start = performance.now();
    console.info('[api]', method, endpoint, {
      url,
      payload: summarizePayload(data)
    });

    try {
      const response = await fetch(url, options);
      const result = await this.handleResponse(response);
      const duration = Math.round(performance.now() - start);
      console.info('[api]', method, endpoint, {
        status: response.status,
        durationMs: duration,
        success: true
      });
      return result;
    } catch (error) {
      const duration = Math.round(performance.now() - start);
      console.error('[api]', method, endpoint, {
        durationMs: duration,
        success: false,
        error: error.message
      });
      throw error;
    }
  },

  /**
   * GET request
   */
  async get(endpoint) {
    return this.request('GET', endpoint);
  },

  /**
   * POST request
   */
  async post(endpoint, data) {
    return this.request('POST', endpoint, data);
  },

  /**
   * PUT request
   */
  async put(endpoint, data) {
    return this.request('PUT', endpoint, data);
  },

  /**
   * DELETE request
   */
  async delete(endpoint) {
    return this.request('DELETE', endpoint);
  }
};

// Make available globally
if (typeof window !== 'undefined') {
  window.api = api;
}