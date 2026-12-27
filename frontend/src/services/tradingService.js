import api from './api';

/**
 * Generate a random idempotency key for order deduplication.
 */
const generateIdempotencyKey = () => {
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
};

export const tradingService = {
  /**
   * Execute simulated BUY order with idempotency key.
   */
  buyStock: async ({ symbol, companyName, quantity, price }) => {
    const response = await api.post('/trading/buy', {
      symbol,
      companyName,
      quantity,
      price,
      idempotencyKey: generateIdempotencyKey(),
    });
    return response.data;
  },

  /**
   * Execute simulated SELL order with idempotency key.
   */
  sellStock: async ({ symbol, quantity, price }) => {
    const response = await api.post('/trading/sell', {
      symbol,
      quantity,
      price,
      idempotencyKey: generateIdempotencyKey(),
    });
    return response.data;
  },

  /**
   * Retrieve transaction history with optional filters.
   * @param {Object} params - { type, symbol, page, limit }
   */
  getTransactions: async (params = {}) => {
    const response = await api.get('/trading/transactions', { params });
    return response.data;
  },

  /**
   * Get enhanced portfolio metrics including realized PnL.
   */
  getPortfolioMetrics: async () => {
    const response = await api.get('/trading/portfolio-metrics');
    return response.data;
  },
};
