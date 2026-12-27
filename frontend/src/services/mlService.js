/**
 * TradeX AI – ML Service (Frontend)
 * Wraps calls to the Python FastAPI ML service for preprocessing endpoints.
 * Base URL points to the FastAPI ML service (default: http://localhost:8000)
 */

import axios from 'axios';

const ML_SERVICE_URL = import.meta.env.VITE_ML_SERVICE_URL || 'http://localhost:8000';

const mlApi = axios.create({
  baseURL: ML_SERVICE_URL,
  timeout: 30000,
  withCredentials: false,
});

export const mlService = {
  /**
   * Trigger the ML preprocessing pipeline for a stock symbol.
   * POST /api/ml/preprocessing/run
   * @param {string} symbol - e.g. 'AAPL'
   */
  runPreprocessing: async (symbol) => {
    try {
      const response = await mlApi.post('/api/ml/preprocessing/run', { symbol: symbol.toUpperCase() });
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Preprocessing request failed.';
      throw new Error(msg);
    }
  },

  /**
   * Get the preprocessing status for a symbol.
   * GET /api/ml/preprocessing/status/{symbol}
   * @param {string} symbol
   */
  getPreprocessingStatus: async (symbol) => {
    try {
      const response = await mlApi.get(`/api/ml/preprocessing/status/${symbol.toUpperCase()}`);
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Status check failed.';
      throw new Error(msg);
    }
  },

  /**
   * Get the full preprocessing quality report for a symbol.
   * GET /api/ml/preprocessing/report/{symbol}
   * @param {string} symbol
   */
  getPreprocessingReport: async (symbol) => {
    try {
      const response = await mlApi.get(`/api/ml/preprocessing/report/${symbol.toUpperCase()}`);
      return response.data;
    } catch (err) {
      // 404 is expected if not yet preprocessed
      if (err.response?.status === 404) {
        return { status: 'not_found', symbol: symbol.toUpperCase(), report: null };
      }
      const msg = err.response?.data?.detail || err.message || 'Report fetch failed.';
      throw new Error(msg);
    }
  },

  /**
   * Get all symbols that have preprocessed datasets available on disk.
   * GET /api/ml/preprocessing/symbols
   */
  getPreprocessedSymbols: async () => {
    try {
      const response = await mlApi.get('/api/ml/preprocessing/symbols');
      return response.data;
    } catch {
      return { success: false, symbols: [] };
    }
  },
};

