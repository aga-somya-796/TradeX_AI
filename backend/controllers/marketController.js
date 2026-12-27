/**
 * Market Controller – Finnhub-backed REST handlers
 * All responses include a `source` field so the frontend can label data correctly.
 */

const finnhub = require('../services/finnhubService');

// Utility: wraps a finnhub call and returns normalised JSON
function handle(res, promise) {
  return promise
    .then((data) => res.json({ status: 'success', data }))
    .catch((err) => {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({
        status: 'error',
        code: err.code || 'MARKET_ERROR',
        message: err.message || 'An unexpected error occurred.',
      });
    });
}

/** GET /api/market/search?q=AAPL */
const searchStocks = (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ status: 'error', message: 'Query parameter q is required.' });
  return handle(res, finnhub.searchSymbol(q));
};

/** GET /api/market/quote/:symbol */
const getQuote = (req, res) => handle(res, finnhub.getQuote(req.params.symbol));

/** GET /api/market/profile/:symbol */
const getProfile = (req, res) => handle(res, finnhub.getProfile(req.params.symbol));

/** GET /api/market/news/:symbol */
const getCompanyNews = (req, res) => handle(res, finnhub.getCompanyNews(req.params.symbol));

/** GET /api/market/news  (general market news) */
const getMarketNews = (req, res) => {
  const category = req.query.category || 'general';
  return handle(res, finnhub.getMarketNews(category));
};

/** GET /api/market/peers/:symbol */
const getPeers = (req, res) => handle(res, finnhub.getPeers(req.params.symbol));

/** GET /api/market/metrics/:symbol */
const getMetrics = (req, res) => handle(res, finnhub.getMetrics(req.params.symbol));

/** GET /api/market/recommendations/:symbol */
const getRecommendations = (req, res) => handle(res, finnhub.getRecommendations(req.params.symbol));

/** GET /api/market/earnings/:symbol */
const getEarnings = (req, res) => handle(res, finnhub.getEarnings(req.params.symbol));

/** GET /api/market/status */
const getMarketStatus = (req, res) => handle(res, finnhub.getMarketStatus());

module.exports = {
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
};

