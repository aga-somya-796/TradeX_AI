/**
 * TradeX AI – PyTorch LSTM & Hybrid Ensemble Service (Frontend)
 * Part 8: Connects frontend to FastAPI ML service for:
 * - PyTorch device info (CUDA/CPU)
 * - LSTM model training and live progress tracking
 * - LSTM predictions and evaluation reports
 * - XGBoost vs LSTM comparison engine
 * - Hybrid Ensemble predictions and weights
 */

import axios from 'axios';

const ML_SERVICE_URL = import.meta.env.VITE_ML_SERVICE_URL || 'http://localhost:8000';

const mlApi = axios.create({
  baseURL: ML_SERVICE_URL,
  timeout: 60000,
  withCredentials: false,
});

export const lstmService = {
  /**
   * GET /api/ml/lstm/device
   * Fetches PyTorch hardware acceleration details (CUDA/CPU).
   */
  getDeviceStatus: async () => {
    const res = await mlApi.get('/api/ml/lstm/device');
    return res.data;
  },

  /**
   * POST /api/ml/lstm/train
   * Triggers background PyTorch LSTM training.
   */
  trainModel: async (symbol, interval = '1d', config = {}) => {
    const payload = {
      symbol: symbol.toUpperCase(),
      interval: interval.toLowerCase(),
      ...config,
    };
    const res = await mlApi.post('/api/ml/lstm/train', payload);
    return res.data;
  },

  /**
   * GET /api/ml/lstm/status/{symbol}?interval={interval}
   * Polls LSTM training progress and epoch loss.
   */
  getTrainingStatus: async (symbol, interval = '1d') => {
    const res = await mlApi.get(`/api/ml/lstm/status/${symbol.toUpperCase()}?interval=${interval.toLowerCase()}`);
    return res.data;
  },

  /**
   * POST /api/ml/lstm/predict
   * Generates out-of-sample prediction using trained PyTorch LSTM.
   */
  predict: async (symbol, interval = '1d') => {
    const res = await mlApi.post('/api/ml/lstm/predict', {
      symbol: symbol.toUpperCase(),
      interval: interval.toLowerCase(),
    });
    return res.data;
  },

  /**
   * GET /api/ml/lstm/report/{symbol}?interval={interval}
   * Retrieves full evaluation report (metrics, confusion matrix, naive baseline).
   */
  getReport: async (symbol, interval = '1d') => {
    const res = await mlApi.get(`/api/ml/lstm/report/${symbol.toUpperCase()}?interval=${interval.toLowerCase()}`);
    return res.data;
  },

  /**
   * GET /api/ml/lstm/models
   * Lists all available trained LSTM models on disk.
   */
  getModels: async () => {
    const res = await mlApi.get('/api/ml/lstm/models');
    return res.data;
  },

  /**
   * GET /api/ml/models/compare/{symbol}?interval={interval}
   * Evaluates and compares XGBoost vs PyTorch LSTM vs Naive Baseline side-by-side.
   */
  getModelComparison: async (symbol, interval = '1d') => {
    const res = await mlApi.get(`/api/ml/models/compare/${symbol.toUpperCase()}?interval=${interval.toLowerCase()}`);
    return res.data;
  },

  /**
   * POST /api/ml/ensemble/predict
   * Generates validation-weighted hybrid prediction with agreement diagnostics.
   */
  predictHybrid: async (symbol, interval = '1d') => {
    const res = await mlApi.post('/api/ml/ensemble/predict', {
      symbol: symbol.toUpperCase(),
      interval: interval.toLowerCase(),
    });
    return res.data;
  },

  /**
   * GET /api/ml/ensemble/report/{symbol}?interval={interval}
   * Evaluates the hybrid ensemble on the untouched test split.
   */
  getEnsembleReport: async (symbol, interval = '1d') => {
    const res = await mlApi.get(`/api/ml/ensemble/report/${symbol.toUpperCase()}?interval=${interval.toLowerCase()}`);
    return res.data;
  },
};

export default lstmService;

