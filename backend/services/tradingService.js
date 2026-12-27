const Portfolio = require('../models/Portfolio');
const Transaction = require('../models/Transaction');

/**
 * Execute Simulated Virtual BUY Order
 * Includes idempotency check to prevent double execution.
 */
const executeBuy = async (userId, { symbol, companyName, quantity, price, idempotencyKey }) => {
  const cleanSymbol = symbol.trim().toUpperCase();
  const qty = parseInt(quantity, 10);
  const execPrice = parseFloat(price);

  // Validate inputs
  if (!qty || qty <= 0 || !Number.isInteger(qty)) {
    const error = new Error('Quantity must be a positive integer.');
    error.statusCode = 400;
    throw error;
  }
  if (!execPrice || execPrice <= 0) {
    const error = new Error('Execution price must be greater than zero.');
    error.statusCode = 400;
    throw error;
  }

  const totalCost = Number((qty * execPrice).toFixed(2));

  // Idempotency check: if a transaction with this key already exists for this user, return it
  if (idempotencyKey) {
    const existingTxn = await Transaction.findOne({ userId, idempotencyKey });
    if (existingTxn) {
      const portfolio = await Portfolio.findOne({ userId });
      return { portfolio, transaction: existingTxn, idempotent: true };
    }
  }

  let portfolio = await Portfolio.findOne({ userId });
  if (!portfolio) {
    portfolio = await Portfolio.create({
      userId,
      virtualBalance: 100000,
      holdings: [],
    });
  }

  if (portfolio.virtualBalance < totalCost) {
    const error = new Error(
      `Insufficient virtual balance. Required $${totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, but your available balance is $${portfolio.virtualBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`
    );
    error.statusCode = 400;
    throw error;
  }

  // Deduct balance atomically
  portfolio.virtualBalance = Number((portfolio.virtualBalance - totalCost).toFixed(2));

  // Update or append holding (weighted average cost basis)
  const existingIndex = portfolio.holdings.findIndex((h) => h.symbol === cleanSymbol);
  if (existingIndex >= 0) {
    const existing = portfolio.holdings[existingIndex];
    const newQty = existing.quantity + qty;
    const newTotalInvested = Number((existing.totalInvested + totalCost).toFixed(2));
    const newAvgPrice = Number((newTotalInvested / newQty).toFixed(6));

    portfolio.holdings[existingIndex].quantity = newQty;
    portfolio.holdings[existingIndex].averageBuyPrice = newAvgPrice;
    portfolio.holdings[existingIndex].totalInvested = newTotalInvested;
    if (companyName) portfolio.holdings[existingIndex].companyName = companyName;
  } else {
    portfolio.holdings.push({
      symbol: cleanSymbol,
      companyName: companyName || cleanSymbol,
      quantity: qty,
      averageBuyPrice: execPrice,
      totalInvested: totalCost,
    });
  }

  await portfolio.save();

  // Create audit transaction entry
  const transactionData = {
    userId,
    symbol: cleanSymbol,
    companyName: companyName || cleanSymbol,
    type: 'BUY',
    quantity: qty,
    price: execPrice,
    totalAmount: totalCost,
    realizedProfitLoss: 0,
    status: 'EXECUTED',
  };
  if (idempotencyKey) transactionData.idempotencyKey = idempotencyKey;

  const transaction = await Transaction.create(transactionData);

  return { portfolio, transaction };
};

/**
 * Execute Simulated Virtual SELL Order
 * Includes idempotency check to prevent double execution.
 */
const executeSell = async (userId, { symbol, quantity, price, idempotencyKey }) => {
  const cleanSymbol = symbol.trim().toUpperCase();
  const qty = parseInt(quantity, 10);
  const execPrice = parseFloat(price);

  // Validate inputs
  if (!qty || qty <= 0 || !Number.isInteger(qty)) {
    const error = new Error('Quantity must be a positive integer.');
    error.statusCode = 400;
    throw error;
  }
  if (!execPrice || execPrice <= 0) {
    const error = new Error('Execution price must be greater than zero.');
    error.statusCode = 400;
    throw error;
  }

  const totalProceeds = Number((qty * execPrice).toFixed(2));

  // Idempotency check
  if (idempotencyKey) {
    const existingTxn = await Transaction.findOne({ userId, idempotencyKey });
    if (existingTxn) {
      const portfolio = await Portfolio.findOne({ userId });
      return { portfolio, transaction: existingTxn, idempotent: true };
    }
  }

  let portfolio = await Portfolio.findOne({ userId });
  if (!portfolio) {
    const error = new Error('Portfolio record not found.');
    error.statusCode = 404;
    throw error;
  }

  const existingIndex = portfolio.holdings.findIndex((h) => h.symbol === cleanSymbol);
  if (existingIndex === -1) {
    const error = new Error(`You do not currently own any shares of ${cleanSymbol}.`);
    error.statusCode = 400;
    throw error;
  }

  const existing = portfolio.holdings[existingIndex];
  if (existing.quantity < qty) {
    const error = new Error(
      `Insufficient shares. You only own ${existing.quantity} shares of ${cleanSymbol}.`
    );
    error.statusCode = 400;
    throw error;
  }

  // Calculate realized profit / loss against cost basis (FIFO avg)
  const costOfSoldShares = Number((qty * existing.averageBuyPrice).toFixed(2));
  const realizedProfitLoss = Number((totalProceeds - costOfSoldShares).toFixed(2));

  // Add proceeds to balance
  portfolio.virtualBalance = Number((portfolio.virtualBalance + totalProceeds).toFixed(2));

  // Update or delete holding
  if (existing.quantity === qty) {
    portfolio.holdings.splice(existingIndex, 1);
  } else {
    existing.quantity -= qty;
    existing.totalInvested = Number((existing.quantity * existing.averageBuyPrice).toFixed(2));
  }

  await portfolio.save();

  // Create audit transaction entry
  const transactionData = {
    userId,
    symbol: cleanSymbol,
    companyName: existing.companyName || cleanSymbol,
    type: 'SELL',
    quantity: qty,
    price: execPrice,
    totalAmount: totalProceeds,
    realizedProfitLoss,
    status: 'EXECUTED',
  };
  if (idempotencyKey) transactionData.idempotencyKey = idempotencyKey;

  const transaction = await Transaction.create(transactionData);

  return { portfolio, transaction };
};

module.exports = {
  executeBuy,
  executeSell,
};
