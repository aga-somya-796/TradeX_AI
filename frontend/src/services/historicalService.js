/**
 * TradeX AI – Historical Data Service (Frontend)
 * Reads historical OHLCV data from the FastAPI ML service.
 * Only reads already-downloaded CSV files. Does NOT trigger downloads.
 */

const ML_SERVICE_URL = import.meta.env.VITE_ML_SERVICE_URL || 'http://localhost:8000';

async function mlGet(path) {
  const res = await fetch(`${ML_SERVICE_URL}${path}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.detail || `ML service error: ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const historicalService = {
  /**
   * Get all downloaded symbols and their metadata summaries.
   */
  listSymbols: () => mlGet('/api/historical/symbols'),

  /**
   * Get historical OHLCV records for a symbol.
   * @param {string} symbol
   * @param {string} interval  '1wk' | '1d' | '1mo'
   * @param {string} [start]   YYYY-MM-DD
   * @param {string} [end]     YYYY-MM-DD
   */
  getData: (symbol, interval = '1d', start, end) => {
    const params = new URLSearchParams({ interval });
    if (start) params.set('start', start);
    if (end) params.set('end', end);
    return mlGet(`/api/historical/${symbol.toUpperCase()}?${params}`);
  },

  /**
   * Get metadata for a downloaded dataset.
   * @param {string} symbol
   * @param {string} interval
   */
  getMetadata: (symbol, interval = '1d') =>
    mlGet(`/api/historical/${symbol.toUpperCase()}/metadata?interval=${interval}`),
};

