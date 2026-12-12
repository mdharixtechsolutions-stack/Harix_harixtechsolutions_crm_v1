/**
 * Harix Tech Solutions - Unified REST API Client
 * Seamlessly interfaces with Node.js Express backend with offline local fallback
 */

const API_BASE_URL = '/api';

const requestHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  try {
    const token = localStorage.getItem('hts_token');
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {}
  return headers;
};

const readApiResponse = async (response) => {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.message || `HTTP ${response.status}: ${response.statusText}`);
  }
  return payload;
};

export const apiClient = {
  async get(endpoint, params = {}) {
    try {
      const url = new URL(`${window.location.origin}${API_BASE_URL}${endpoint}`);
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) url.searchParams.append(k, v);
      });
      const res = await fetch(url.toString(), {
        headers: requestHeaders()
      });
      return await readApiResponse(res);
    } catch (err) {
      console.warn(`[API GET ${endpoint}]`, err.message);
      return { success: false, message: err.message };
    }
  },

  async post(endpoint, data = {}) {
    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: requestHeaders(),
        body: JSON.stringify(data)
      });
      return await readApiResponse(res);
    } catch (err) {
      console.warn(`[API POST ${endpoint}]`, err.message);
      return { success: false, message: err.message };
    }
  },

  async put(endpoint, data = {}) {
    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'PUT',
        headers: requestHeaders(),
        body: JSON.stringify(data)
      });
      return await readApiResponse(res);
    } catch (err) {
      console.warn(`[API PUT ${endpoint}]`, err.message);
      return { success: false, message: err.message };
    }
  },

  async delete(endpoint) {
    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'DELETE',
        headers: requestHeaders()
      });
      return await readApiResponse(res);
    } catch (err) {
      console.warn(`[API DELETE ${endpoint}]`, err.message);
      return { success: false, message: err.message };
    }
  }
};

export default apiClient;
