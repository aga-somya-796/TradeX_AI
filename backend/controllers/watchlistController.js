const Watchlist = require('../models/Watchlist');

/**
 * Retrieve Authenticated User's Watchlist
 * GET /api/watchlist
 */
const getWatchlist = async (req, res, next) => {
  try {
    const items = await Watchlist.find({ userId: req.user._id }).sort({ addedAt: -1 });
    res.status(200).json({
      status: 'success',
      count: items.length,
      watchlist: items,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Add Security to User's Watchlist
 * POST /api/watchlist
 */
const addToWatchlist = async (req, res, next) => {
  try {
    const { symbol, companyName } = req.body;
    if (!symbol) {
      return res.status(400).json({
        status: 'error',
        message: 'Stock symbol is required.',
      });
    }

    const cleanSymbol = symbol.trim().toUpperCase();

    const existing = await Watchlist.findOne({
      userId: req.user._id,
      symbol: cleanSymbol,
    });

    if (existing) {
      return res.status(400).json({
        status: 'fail',
        message: `${cleanSymbol} is already in your watchlist.`,
      });
    }

    const item = await Watchlist.create({
      userId: req.user._id,
      symbol: cleanSymbol,
      companyName: companyName ? companyName.trim() : cleanSymbol,
    });

    res.status(201).json({
      status: 'success',
      message: `${cleanSymbol} added to watchlist.`,
      item,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Remove Security from Watchlist
 * DELETE /api/watchlist/:symbol
 */
const removeFromWatchlist = async (req, res, next) => {
  try {
    const { symbol } = req.params;
    if (!symbol) {
      return res.status(400).json({
        status: 'error',
        message: 'Stock symbol parameter is required.',
      });
    }

    const cleanSymbol = symbol.trim().toUpperCase();

    const result = await Watchlist.findOneAndDelete({
      userId: req.user._id,
      symbol: cleanSymbol,
    });

    if (!result) {
      return res.status(404).json({
        status: 'error',
        message: `${cleanSymbol} was not found in your watchlist.`,
      });
    }

    res.status(200).json({
      status: 'success',
      message: `${cleanSymbol} removed from watchlist.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
};

