/**
 * Health check controller
 * Endpoint: GET /api/health
 */
const getHealthStatus = (req, res) => {
  return res.status(200).json({
    status: 'success',
    message: 'TradeX AI backend is running'
  });
};

module.exports = {
  getHealthStatus
};

