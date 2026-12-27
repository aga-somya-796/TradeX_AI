/**
 * TradeX AI – Ensemble & Comparison Routes
 * Part 8: Endpoints for model comparison and hybrid prediction
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getModelComparison,
  predictHybrid,
  getEnsembleReport,
} = require('../controllers/ensembleController');

// GET /api/ml/models/compare/:symbol - Comparison between XGBoost and LSTM
router.get('/compare/:symbol', getModelComparison);

// POST /api/ml/ensemble/predict - Hybrid ensemble prediction (requires auth)
router.post('/predict', protect, predictHybrid);

// GET /api/ml/ensemble/report/:symbol - Hybrid ensemble test evaluation
router.get('/report/:symbol', getEnsembleReport);

module.exports = router;

