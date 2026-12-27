/**
 * TradeX AI – PyTorch LSTM Routes
 * Part 8: Endpoints for PyTorch LSTM training, status, prediction, and reports
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getLSTMDevice,
  trainLSTM,
  getLSTMStatus,
  predictLSTM,
  getLSTMReport,
  getLSTMModels,
} = require('../controllers/lstmController');

// GET /api/ml/lstm/device - PyTorch hardware acceleration details
router.get('/device', getLSTMDevice);

// POST /api/ml/lstm/train - Train PyTorch LSTM (requires auth)
router.post('/train', protect, trainLSTM);

// GET /api/ml/lstm/status/:symbol - Training status
router.get('/status/:symbol', getLSTMStatus);

// POST /api/ml/lstm/predict - Generate LSTM prediction (requires auth)
router.post('/predict', protect, predictLSTM);

// GET /api/ml/lstm/report/:symbol - Evaluation metrics & confusion matrix
router.get('/report/:symbol', getLSTMReport);

// GET /api/ml/lstm/models - List trained models
router.get('/models', getLSTMModels);

module.exports = router;

