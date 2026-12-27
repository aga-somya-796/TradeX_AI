/**
 * TradeX AI – XGBoost Service (Frontend)
 * Calls the FastAPI ML service for GPU/CPU device info, model training, evaluation, and predictions.
 */

import axios from 'axios';

const ML_SERVICE_URL = import.meta.env.VITE_ML_SERVICE_URL || 'http://localhost:8000';

const mlApi = axios.create({
  baseURL: ML_SERVICE_URL,
  timeout: 45000,
  withCredentials: false,
});

export const xgboostService = {
  /**
   * GET /api/ml/xgboost/device
   * Fetches host GPU/CPU hardware acceleration details.
   */
  getDeviceStatus: async () => {
    const res = await mlApi.get('/api/ml/xgboost/device');
    return res.data;
  },

  /**
   * POST /api/ml/xgboost/train
   * Triggers background XGBoost training for both Close and Return models.
   */
  trainModel: async (symbol) => {
    const res = await mlApi.post('/api/ml/xgboost/train', { symbol: symbol.toUpperCase() });
    return res.data;
  },

  /**
   * GET /api/ml/xgboost/status/{symbol}
   * Polls training progress.
   */
  getTrainingStatus: async (symbol) => {
    const res = await mlApi.get(`/api/ml/xgboost/status/${symbol.toUpperCase()}`);
    return res.data;
  },

  /**
   * POST /api/ml/xgboost/predict
   * Generates live forecasted close price, percentage return, and direction.
   */
  predict: async (symbol) => {
    const res = await mlApi.post('/api/ml/xgboost/predict', { symbol: symbol.toUpperCase() });
    return res.data;
  },

  /**
   * GET /api/ml/xgboost/report/{symbol}
   * Retrieves evaluation report (MAE, RMSE, R², directional accuracy).
   */
  getReport: async (symbol) => {
    const res = await mlApi.get(`/api/ml/xgboost/report/${symbol.toUpperCase()}`);
    return res.data;
  },

  /**
   * GET /api/ml/xgboost/feature-importance/{symbol}
   * Retrieves ranked feature importance and top 10 features.
   */
  getFeatureImportance: async (symbol) => {
    const res = await mlApi.get(`/api/ml/xgboost/feature-importance/${symbol.toUpperCase()}`);
    return res.data;
  },

  /**
   * GET /api/ml/xgboost/metrics/{symbol}
   * Full train/val/test regression + classification metrics with confusion matrix.
   */
  getFullMetrics: async (symbol) => {
    const res = await mlApi.get(`/api/ml/xgboost/metrics/${symbol.toUpperCase()}`);
    return res.data;
  },

  /**
   * GET /api/ml/xgboost/models
   * Lists all trained models available on disk.
   */
  listModels: async () => {
    const res = await mlApi.get('/api/ml/xgboost/models');
    return res.data;
  },
};

