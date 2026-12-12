import { apiClient } from './api.js';

export const authService = {
  async login(username, password) {
    try { localStorage.removeItem('hts_token'); } catch {}
    const res = await apiClient.post('/auth/login', { username, password });
    if (res?.success && res.token) {
      try { localStorage.setItem('hts_token', res.token); } catch {}
    }
    return res;
  },

  setStoredToken(token) {
    try {
      if (token) localStorage.setItem('hts_token', token);
      else localStorage.removeItem('hts_token');
    } catch {}
  },

  async checkDailyPunchStatus(userId, date) {
    const res = await apiClient.get('/auth/punch-status', { userId, date });
    return res;
  },

  async submitPunchAttendance(punchPayload) {
    const res = await apiClient.post('/auth/punch', punchPayload);
    return res;
  },

  async submitPunchOut(punchPayload) {
    return apiClient.post('/auth/punch-out', punchPayload);
  },

  getCurrentStoredUser() {
    try {
      if (!localStorage.getItem('hts_token')) return null;
      const user = localStorage.getItem('hts_user');
      return user ? JSON.parse(user) : null;
    } catch (e) {
      return null;
    }
  },

  setStoredUser(user) {
    try {
      if (user) localStorage.setItem('hts_user', JSON.stringify(user));
      else {
        localStorage.removeItem('hts_user');
        localStorage.removeItem('hts_token');
      }
    } catch (e) {}
  }
};

export default authService;
