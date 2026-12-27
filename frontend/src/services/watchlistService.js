import api from './api';

export const watchlistService = {
  /**
   * Fetch authenticated user's watchlist from MongoDB
   */
  getWatchlist: async () => {
    const response = await api.get('/watchlist');
    return response.data;
  },

  /**
   * Add stock to user's MongoDB watchlist
   */
  addToWatchlist: async (symbol, companyName) => {
    const response = await api.post('/watchlist', { symbol, companyName });
    return response.data;
  },

  /**
   * Remove stock from user's MongoDB watchlist
   */
  removeFromWatchlist: async (symbol) => {
    const response = await api.delete(`/watchlist/${symbol}`);
    return response.data;
  },
};

