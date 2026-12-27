const { executeBuy, executeSell } = require('../services/tradingService');
const Transaction = require('../models/Transaction');
const Portfolio = require('../models/Portfolio');

/**
 * Execute Simulated BUY Order
 * POST /api/trading/buy
 */
const buy = async (req, res, next) => {
  try {
    const { symbol, companyName, quantity, price, idempotencyKey } = req.body;
    const result = await executeBuy(req.user._id, {
      symbol,
      companyName,
      quantity,
      price,
      idempotencyKey: idempotencyKey || null,
    });

    res.status(200).json({
      status: 'success',
      message: result.idempotent
        ? `Duplicate request detected — returning existing BUY order for ${symbol.toUpperCase()}.`
        : `Executed BUY order: ${quantity} shares of ${symbol.toUpperCase()} @ $${parseFloat(price).toFixed(2)}.`,
      idempotent: result.idempotent || false,
      portfolio: result.portfolio,
      transaction: result.transaction,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Execute Simulated SELL Order
 * POST /api/trading/sell
 */
const sell = async (req, res, next) => {
  try {
    const { symbol, quantity, price, idempotencyKey } = req.body;
    const result = await executeSell(req.user._id, {
      symbol,
      quantity,
      price,
      idempotencyKey: idempotencyKey || null,
    });

    res.status(200).json({
      status: 'success',
      message: result.idempotent
        ? `Duplicate request detected — returning existing SELL order for ${symbol.toUpperCase()}.`
        : `Executed SELL order: ${quantity} shares of ${symbol.toUpperCase()} @ $${parseFloat(price).toFixed(2)}.`,
      idempotent: result.idempotent || false,
      portfolio: result.portfolio,
      transaction: result.transaction,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Retrieve User's Historical Transactions
 * GET /api/trading/transactions
 * Query params: type (BUY|SELL), symbol, page, limit
 */
const getTransactions = async (req, res, next) => {
  try {
    const { type, symbol, page = 1, limit = 20 } = req.query;

    const query = { userId: req.user._id };
    if (type && ['BUY', 'SELL'].includes(type.toUpperCase())) {
      query.type = type.toUpperCase();
    }
    if (symbol) {
      query.symbol = symbol.toUpperCase().trim();
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const totalCount = await Transaction.countDocuments(query);
    const transactions = await Transaction.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    // Aggregate stats
    const buyAgg = await Transaction.aggregate([
      { $match: { userId: req.user._id, type: 'BUY' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]);
    const sellAgg = await Transaction.aggregate([
      { $match: { userId: req.user._id, type: 'SELL' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 }, totalPnL: { $sum: '$realizedProfitLoss' } } },
    ]);

    res.status(200).json({
      status: 'success',
      totalCount,
      count: transactions.length,
      page: parseInt(page, 10),
      totalPages: Math.ceil(totalCount / parseInt(limit, 10)) || 1,
      transactions,
      stats: {
        totalBuyVolume: buyAgg[0]?.total || 0,
        totalBuyCount: buyAgg[0]?.count || 0,
        totalSellVolume: sellAgg[0]?.total || 0,
        totalSellCount: sellAgg[0]?.count || 0,
        totalRealizedPnL: sellAgg[0]?.totalPnL || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get enhanced portfolio with computed metrics
 * GET /api/portfolio (enhanced version)
 */
const getPortfolioWithMetrics = async (req, res, next) => {
  try {
    let portfolio = await Portfolio.findOne({ userId: req.user._id });

    if (!portfolio) {
      portfolio = await Portfolio.create({
        userId: req.user._id,
        virtualBalance: 100000,
        holdings: [],
      });
    }

    // Get total realized P/L from all SELL transactions
    const sellAgg = await Transaction.aggregate([
      { $match: { userId: req.user._id, type: 'SELL' } },
      { $group: { _id: null, totalRealizedPnL: { $sum: '$realizedProfitLoss' } } },
    ]);
    const totalRealizedPnL = sellAgg[0]?.totalRealizedPnL || 0;

    // Compute total invested from holdings (cost basis)
    const totalInvested = portfolio.holdings.reduce((sum, h) => sum + h.totalInvested, 0);

    res.status(200).json({
      status: 'success',
      portfolio,
      metrics: {
        virtualBalance: portfolio.virtualBalance,
        totalInvested: Number(totalInvested.toFixed(2)),
        totalRealizedPnL: Number(totalRealizedPnL.toFixed(2)),
        holdingCount: portfolio.holdings.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  buy,
  sell,
  getTransactions,
  getPortfolioWithMetrics,
};
