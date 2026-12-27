/**
 * Market Routes – Finnhub stock data endpoints
 * All routes proxied through backend to keep API key secure.
 */

const express = require('express');
const router = express.Router();
const {
  searchStocks,
  getQuote,
  getProfile,
  getCompanyNews,
  getMarketNews,
  getPeers,
  getMetrics,
  getRecommendations,
  getEarnings,
  getMarketStatus,
} = require('../controllers/marketController');

// Rate limiter for market data (separate from auth limiter)
const rateLimit = require('express-rate-limit');
const marketLimiter = rateLimit({
  windowMs: 60_000,  // 1 minute
  max: 60,           // 60 req/min per IP – respects Finnhub free plan limits
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many market data requests. Please slow down.' },
});

router.use(marketLimiter);

router.get('/status',                 getMarketStatus);
router.get('/search',                 searchStocks);
router.get('/news',                   getMarketNews);
router.get('/quote/:symbol',          getQuote);
router.get('/profile/:symbol',        getProfile);
router.get('/news/:symbol',           getCompanyNews);
router.get('/peers/:symbol',          getPeers);
router.get('/metrics/:symbol',        getMetrics);
router.get('/recommendations/:symbol',getRecommendations);
router.get('/earnings/:symbol',       getEarnings);

module.exports = router;

