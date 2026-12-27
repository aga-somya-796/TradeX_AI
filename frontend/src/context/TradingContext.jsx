import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { DEMO_STOCKS } from '../data/demoStocks';
import { INITIAL_HOLDINGS, INITIAL_TRANSACTIONS } from '../data/demoTransactions';
import { portfolioService } from '../services/portfolioService';
import { tradingService } from '../services/tradingService';
import { useAuth } from './AuthContext';

const TradingContext = createContext();

const STORAGE_KEY = 'tradex_trading_state_v1';
const INITIAL_BALANCE = 100000; // ₹1,00,000 Initial Virtual Capital

export function TradingProvider({ children }) {
  const { isAuthenticated } = useAuth();

  // Local simulated trading state (resilient fallback)
  const [tradingState, setTradingState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.balance === 'number') {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read trading state from localStorage:', e);
    }

    const seedInvested = INITIAL_HOLDINGS.reduce(
      (sum, h) => sum + h.quantity * h.avgPrice,
      0
    );
    return {
      balance: Math.max(0, INITIAL_BALANCE - seedInvested),
      holdings: INITIAL_HOLDINGS,
      transactions: INITIAL_TRANSACTIONS,
      totalRealizedPnL: 0,
    };
  });

  // Track whether a buy/sell order is currently processing (prevents double-click)
  const [isOrderProcessing, setIsOrderProcessing] = useState(false);

  // Global toast notification state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  const hideToast = () => {
    setToast(null);
  };

  // Synchronize with MongoDB when authenticated
  const syncWithBackend = async () => {
    if (!isAuthenticated) return;
    try {
      const [portData, txnData, metricsData] = await Promise.all([
        portfolioService.getPortfolio(),
        tradingService.getTransactions({ limit: 100 }),
        tradingService.getPortfolioMetrics().catch(() => null),
      ]);

      if (portData && portData.portfolio) {
        setTradingState((prev) => ({
          ...prev,
          balance: portData.portfolio.virtualBalance,
          holdings: portData.portfolio.holdings.map((h) => ({
            symbol: h.symbol,
            name: h.companyName || h.symbol,
            quantity: h.quantity,
            avgPrice: h.averageBuyPrice,
            currentPrice: h.averageBuyPrice,
          })),
          transactions: (txnData && txnData.transactions) ? txnData.transactions : prev.transactions,
          totalRealizedPnL: metricsData?.metrics?.totalRealizedPnL || 0,
        }));
      }
    } catch (err) {
      console.warn('[TradeX] Portfolio sync from backend warning:', err.formattedMessage || err);
    }
  };

  useEffect(() => {
    syncWithBackend();
  }, [isAuthenticated]);

  // Keep localStorage updated for guest/offline fallback
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tradingState));
    } catch (e) {
      console.warn('Could not save trading state to localStorage:', e);
    }
  }, [tradingState]);

  // Helper to look up latest simulated price for a stock
  const getLatestPrice = (symbol) => {
    const stock = DEMO_STOCKS.find((s) => s.symbol === symbol);
    return stock ? stock.price : 0;
  };

  // Calculated Metrics
  const holdingsWithMetrics = tradingState.holdings.map((h) => {
    const currentPrice = getLatestPrice(h.symbol) || h.currentPrice || h.avgPrice;
    const investedVal = h.quantity * h.avgPrice;
    const currentVal = h.quantity * currentPrice;
    const pnl = currentVal - investedVal;
    const returnPct = investedVal > 0 ? (pnl / investedVal) * 100 : 0;
    return {
      ...h,
      currentPrice,
      investedVal,
      currentVal,
      pnl,
      returnPct,
    };
  });

  const totalInvested = holdingsWithMetrics.reduce((sum, h) => sum + h.investedVal, 0);
  const currentPortfolioValue = holdingsWithMetrics.reduce((sum, h) => sum + h.currentVal, 0);
  const totalPnL = currentPortfolioValue - totalInvested;
  const overallReturnPct = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
  const totalNetWorth = tradingState.balance + currentPortfolioValue;

  /**
   * Execute Virtual BUY Order (Connected to Backend API when authenticated)
   */
  const buyStock = async ({ symbol, name, quantity, price }) => {
    const qty = parseInt(quantity, 10);
    const executionPrice = parseFloat(price);

    if (!symbol) return { success: false, message: 'Stock symbol is required.' };
    if (!qty || qty <= 0) return { success: false, message: 'Quantity must be a positive integer.' };
    if (!executionPrice || executionPrice <= 0) return { success: false, message: 'Invalid price value.' };

    const totalCost = qty * executionPrice;

    // 1. If user is authenticated, route order to real MongoDB backend
    if (isAuthenticated) {
      try {
        const data = await tradingService.buyStock({
          symbol,
          companyName: name,
          quantity: qty,
          price: executionPrice,
        });

        // Update state directly from backend MongoDB record
        setTradingState((prev) => ({
          balance: data.portfolio.virtualBalance,
          holdings: data.portfolio.holdings.map((h) => ({
            symbol: h.symbol,
            name: h.companyName || h.symbol,
            quantity: h.quantity,
            avgPrice: h.averageBuyPrice,
            currentPrice: executionPrice,
          })),
          transactions: [data.transaction, ...prev.transactions],
          totalRealizedPnL: prev.totalRealizedPnL || 0,
        }));

        const successMsg = `Executed BUY: ${qty} shares of ${symbol.toUpperCase()} for ₹${totalCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
        showToast(successMsg, 'success');
        return { success: true, message: successMsg };
      } catch (err) {
        const errMsg = err.formattedMessage || 'Buy order execution failed on backend.';
        showToast(errMsg, 'error');
        return { success: false, message: errMsg };
      }
    }

    // 2. Unauthenticated / Guest fallback simulation
    if (totalCost > tradingState.balance) {
      const err = `Insufficient funds. Required ₹${totalCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}, but only ₹${tradingState.balance.toLocaleString('en-IN', { maximumFractionDigits: 2 })} is available.`;
      showToast(err, 'error');
      return { success: false, message: err };
    }

    setTradingState((prev) => {
      const newBalance = prev.balance - totalCost;
      const existingIndex = prev.holdings.findIndex((h) => h.symbol === symbol);
      let newHoldings = [...prev.holdings];

      if (existingIndex >= 0) {
        const existing = newHoldings[existingIndex];
        const newQty = existing.quantity + qty;
        const newAvgPrice = (existing.quantity * existing.avgPrice + totalCost) / newQty;
        newHoldings[existingIndex] = {
          ...existing,
          quantity: newQty,
          avgPrice: newAvgPrice,
          currentPrice: executionPrice,
        };
      } else {
        newHoldings.push({
          symbol,
          name: name || symbol,
          quantity: qty,
          avgPrice: executionPrice,
          currentPrice: executionPrice,
        });
      }

      const newTxn = {
        id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
        symbol,
        name: name || symbol,
        type: 'BUY',
        quantity: qty,
        price: executionPrice,
        totalAmount: totalCost,
        date: new Date().toISOString().replace('T', ' ').substring(0, 19),
        status: 'EXECUTED',
      };

      return {
        balance: newBalance,
        holdings: newHoldings,
        transactions: [newTxn, ...prev.transactions],
      };
    });

    const successMsg = `Executed BUY: ${qty} shares of ${symbol} for ₹${totalCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    showToast(successMsg, 'success');
    return { success: true, message: successMsg };
  };

  /**
   * Execute Virtual SELL Order (Connected to Backend API when authenticated)
   */
  const sellStock = async ({ symbol, name, quantity, price }) => {
    const qty = parseInt(quantity, 10);
    const executionPrice = parseFloat(price);

    if (!symbol) return { success: false, message: 'Stock symbol is required.' };
    if (!qty || qty <= 0) return { success: false, message: 'Quantity must be a positive integer.' };
    if (!executionPrice || executionPrice <= 0) return { success: false, message: 'Invalid price value.' };

    const totalProceeds = qty * executionPrice;

    // 1. If user is authenticated, route order to real MongoDB backend
    if (isAuthenticated) {
      try {
        const data = await tradingService.sellStock({
          symbol,
          quantity: qty,
          price: executionPrice,
        });

        setTradingState((prev) => ({
          balance: data.portfolio.virtualBalance,
          holdings: data.portfolio.holdings.map((h) => ({
            symbol: h.symbol,
            name: h.companyName || h.symbol,
            quantity: h.quantity,
            avgPrice: h.averageBuyPrice,
            currentPrice: executionPrice,
          })),
          transactions: [data.transaction, ...prev.transactions],
          totalRealizedPnL: (prev.totalRealizedPnL || 0) + (data.transaction.realizedProfitLoss || 0),
        }));

        const successMsg = `Executed SELL: ${qty} shares of ${symbol.toUpperCase()} for ₹${totalProceeds.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
        showToast(successMsg, 'success');
        return { success: true, message: successMsg };
      } catch (err) {
        const errMsg = err.formattedMessage || 'Sell order execution failed on backend.';
        showToast(errMsg, 'error');
        return { success: false, message: errMsg };
      }
    }

    // 2. Unauthenticated / Guest fallback simulation
    const existingHolding = tradingState.holdings.find((h) => h.symbol === symbol);

    if (!existingHolding || existingHolding.quantity < qty) {
      const available = existingHolding ? existingHolding.quantity : 0;
      const err = `Insufficient holdings. You only have ${available} shares of ${symbol} to sell.`;
      showToast(err, 'error');
      return { success: false, message: err };
    }

    setTradingState((prev) => {
      const newBalance = prev.balance + totalProceeds;
      let newHoldings = [];

      for (const h of prev.holdings) {
        if (h.symbol === symbol) {
          const remainingQty = h.quantity - qty;
          if (remainingQty > 0) {
            newHoldings.push({
              ...h,
              quantity: remainingQty,
              currentPrice: executionPrice,
            });
          }
        } else {
          newHoldings.push(h);
        }
      }

      const newTxn = {
        id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
        symbol,
        name: name || symbol,
        type: 'SELL',
        quantity: qty,
        price: executionPrice,
        totalAmount: totalProceeds,
        date: new Date().toISOString().replace('T', ' ').substring(0, 19),
        status: 'EXECUTED',
      };

      return {
        balance: newBalance,
        holdings: newHoldings,
        transactions: [newTxn, ...prev.transactions],
        totalRealizedPnL: prev.totalRealizedPnL || 0,
      };
    });

    const successMsg = `Executed SELL: ${qty} shares of ${symbol} for $${totalProceeds.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    showToast(successMsg, 'success');
    return { success: true, message: successMsg };
  };

  /**
   * Reset Virtual Account to $100,000 cash
   */
  const resetTradingAccount = () => {
    const freshState = {
      balance: INITIAL_BALANCE,
      holdings: [],
      transactions: [],
      totalRealizedPnL: 0,
    };
    setTradingState(freshState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(freshState));
    } catch (e) {
      console.warn(e);
    }
    showToast('Virtual paper trading portfolio reset to $100,000 initial capital.', 'info');
  };

  return (
    <TradingContext.Provider
      value={{
        balance: tradingState.balance,
        holdings: holdingsWithMetrics,
        rawHoldings: tradingState.holdings,
        transactions: tradingState.transactions,
        totalInvested,
        currentPortfolioValue,
        totalPnL,
        totalRealizedPnL: tradingState.totalRealizedPnL || 0,
        overallReturnPct,
        totalNetWorth,
        isOrderProcessing,
        buyStock,
        sellStock,
        resetTradingAccount,
        syncWithBackend,
        toast,
        showToast,
        hideToast,
      }}
    >
      {children}
    </TradingContext.Provider>
  );
}

export function useTrading() {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return context;
}
