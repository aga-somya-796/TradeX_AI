import api from './api';

export const userService = {
  /**
   * Fetch authenticated user profile
   */
  getProfile: async () => {
    const response = await api.get('/users/profile');
    return response.data;
  },

  /**
   * Update user display name
   */
  updateProfile: async (name) => {
    const response = await api.put('/users/profile', { name });
    return response.data;
  },
};

