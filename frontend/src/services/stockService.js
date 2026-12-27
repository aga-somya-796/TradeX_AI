/**
 * TradeX AI - Stock Data Service
 * Centralizes data querying for market discovery, quotes, and historical price action.
 * (In Part 4, this service will be wired to live WebSocket and REST endpoints).
 */

import { DEMO_STOCKS } from '../data/demoStocks';
import { DEMO_INDICES } from '../data/demoMarketData';

export const stockService = {
  /**
   * Retrieve all monitored stocks
   */
  getAllStocks: () => {
    // TODO: Connect to backend GET /api/stocks in Part 4
    return [...DEMO_STOCKS];
  },

  /**
   * Fetch single stock by ticker symbol
   */
  getStockBySymbol: (symbol) => {
    if (!symbol) return null;
    const clean = symbol.toUpperCase().trim();
    return DEMO_STOCKS.find((s) => s.symbol === clean) || null;
  },

  /**
   * Filter and search stocks with sector / query match
   */
  searchStocks: (query = '', sector = 'All') => {
    let result = [...DEMO_STOCKS];

    if (sector && sector !== 'All') {
      result = result.filter((s) => s.sector === sector || s.category === sector);
    }

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      result = result.filter(
        (s) =>
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.sector.toLowerCase().includes(q)
      );
    }

    return result;
  },

  /**
   * Top Gainers ranked by % change
   */
  getTopGainers: (limit = 4) => {
    return [...DEMO_STOCKS]
      .filter((s) => s.pctChange > 0)
      .sort((a, b) => b.pctChange - a.pctChange)
      .slice(0, limit);
  },

  /**
   * Top Losers ranked by % change
   */
  getTopLosers: (limit = 4) => {
    return [...DEMO_STOCKS]
      .filter((s) => s.pctChange < 0)
      .sort((a, b) => a.pctChange - b.pctChange)
      .slice(0, limit);
  },

  /**
   * Retrieve market benchmark indices (NIFTY 50, SENSEX, etc.)
   */
  getIndices: () => {
    return [...DEMO_INDICES];
  },

  /**
   * Fetch historical series for stock or index
   */
  getHistoricalData: (symbol, timeframe = '1D') => {
    const stock = DEMO_STOCKS.find((s) => s.symbol === symbol);
    if (stock && stock.history && stock.history[timeframe]) {
      return stock.history[timeframe];
    }
    const index = DEMO_INDICES.find((i) => i.symbol === symbol);
    if (index && index.history && index.history[timeframe]) {
      return index.history[timeframe];
    }
    // Fallback baseline series
    return [100, 101, 102, 101.5, 103, 102.8, 104];
  }
};

