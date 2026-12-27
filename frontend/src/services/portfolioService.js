import api from './api';

export const portfolioService = {
  /**
   * Fetch authenticated user's portfolio from MongoDB
   */
  getPortfolio: async () => {
    const response = await api.get('/portfolio');
    return response.data;
  },
};

