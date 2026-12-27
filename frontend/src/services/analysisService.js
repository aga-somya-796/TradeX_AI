/**
 * TradeX AI – Analysis Service (Frontend)
 * Handles analysis request and status polling via the Node.js backend.
 */

import api from './api';

/**
 * POST /api/analysis/request
 * Triggers a historical data download (or reuses existing dataset).
 */
export const requestAnalysis = ({ symbol, years = 10, interval = '1d' }) =>
  api.post('/analysis/request', { symbol, years, interval });

/**
 * GET /api/analysis/status/:jobId
 * Returns the current download job status.
 */
export const getAnalysisStatus = (jobId) => api.get(`/analysis/status/${jobId}`);

