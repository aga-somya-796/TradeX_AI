/**
 * TradeX AI – Market Service (Frontend)
 * Wraps all calls to the Node.js backend market routes.
 * The Finnhub API key lives exclusively on the backend.
 */

import api from './api';

export const marketService = {
  /**
   * Search stocks by name or ticker via Finnhub.
   * @param {string} query
   */
  search: (query) => api.get('/market/search', { params: { q: query } }),

  /**
   * Get real-time quote for a US stock symbol.
   * @param {string} symbol
   */
  getQuote: (symbol) => api.get(`/market/quote/${symbol.toUpperCase()}`),

  /**
   * Get company profile (name, logo, exchange, sector, etc.)
   * @param {string} symbol
   */
  getProfile: (symbol) => api.get(`/market/profile/${symbol.toUpperCase()}`),

  /**
   * Get company news (last 30 days).
   * @param {string} symbol
   */
  getCompanyNews: (symbol) => api.get(`/market/news/${symbol.toUpperCase()}`),

  /**
   * Get general market news.
   * @param {string} [category='general']
   */
  getMarketNews: (category = 'general') => api.get('/market/news', { params: { category } }),

  /**
   * Get stock peers (similar companies).
   * @param {string} symbol
   */
  getPeers: (symbol) => api.get(`/market/peers/${symbol.toUpperCase()}`),

  /**
   * Get basic financial metrics.
   * @param {string} symbol
   */
  getMetrics: (symbol) => api.get(`/market/metrics/${symbol.toUpperCase()}`),

  /**
   * Get analyst buy/sell recommendations.
   * @param {string} symbol
   */
  getRecommendations: (symbol) => api.get(`/market/recommendations/${symbol.toUpperCase()}`),

  /**
   * Get earnings history.
   * @param {string} symbol
   */
  getEarnings: (symbol) => api.get(`/market/earnings/${symbol.toUpperCase()}`),

  /**
   * Get US market open/closed status.
   */
  getMarketStatus: () => api.get('/market/status'),
};

