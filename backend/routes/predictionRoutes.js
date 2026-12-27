/**
 * TradeX AI – Prediction Routes
 * Part 7 Enhancement: Prediction tracking & evaluation endpoints
 */

const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  recordPrediction,
  getPredictionHistory,
  getPredictionPerformance,
  getPredictionById,
  evaluatePendingPredictions,
} = require('../controllers/predictionController');

// POST   /api/ml/predictions/record          — Record a new prediction (auth optional)
router.post('/record', protect, recordPrediction);

// GET    /api/ml/predictions/history/:symbol — Paginated history per symbol
router.get('/history/:symbol', protect, getPredictionHistory);

// GET    /api/ml/predictions/performance/:symbol — Aggregated real-world accuracy
router.get('/performance/:symbol', protect, getPredictionPerformance);

// POST   /api/ml/predictions/evaluate-pending — Evaluate elapsed PENDING predictions
router.post('/evaluate-pending', protect, evaluatePendingPredictions);

// GET    /api/ml/predictions/:predictionId   — Single prediction detail
router.get('/:predictionId', protect, getPredictionById);

module.exports = router;

