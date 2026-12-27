import api from './api';

export const authService = {
  /**
   * Register new user
   */
  register: async (name, email, password) => {
    const response = await api.post('/auth/register', { name, email, password });
    return response.data;
  },

  /**
   * Login user (sets HTTP-only cookie)
   */
  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },

  /**
   * Logout user (clears HTTP-only cookie)
   */
  logout: async () => {
    const response = await api.post('/auth/logout');
    return response.data;
  },

  /**
   * Fetch current authenticated session
   */
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
};

