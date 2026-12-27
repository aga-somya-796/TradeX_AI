const express = require('express');
const router = express.Router();
const { buy, sell, getTransactions, getPortfolioWithMetrics } = require('../controllers/tradingController');
const { protect } = require('../middleware/authMiddleware');
const { buyValidator, sellValidator } = require('../validators/tradingValidator');
const { validate } = require('../middleware/validateMiddleware');

router.use(protect);

router.post('/buy', buyValidator, validate, buy);
router.post('/sell', sellValidator, validate, sell);
router.get('/transactions', getTransactions);
// Enhanced portfolio endpoint (with realized PnL metrics)
router.get('/portfolio-metrics', getPortfolioWithMetrics);

module.exports = router;
