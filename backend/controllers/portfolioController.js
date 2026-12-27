const Portfolio = require('../models/Portfolio');

/**
 * Retrieve Authenticated User's Portfolio
 * GET /api/portfolio
 */
const getPortfolio = async (req, res, next) => {
  try {
    let portfolio = await Portfolio.findOne({ userId: req.user._id });

    // Initialize with ₹1,00,000 virtual balance if not yet created
    if (!portfolio) {
      portfolio = await Portfolio.create({
        userId: req.user._id,
        virtualBalance: 100000,
        holdings: [],
      });
    }

    res.status(200).json({
      status: 'success',
      portfolio,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPortfolio,
};

