import React, { createContext, useContext, useState, useEffect } from 'react';
import { DEMO_STOCKS } from '../data/demoStocks';
import { watchlistService } from '../services/watchlistService';
import { useAuth } from './AuthContext';

const WatchlistContext = createContext();

const STORAGE_KEY = 'tradex_watchlist';
const DEFAULT_SYMBOLS = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY'];

export function WatchlistProvider({ children }) {
  const { isAuthenticated } = useAuth();

  const [watchlistSymbols, setWatchlistSymbols] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read watchlist from localStorage:', e);
    }
    return DEFAULT_SYMBOLS;
  });

  // Sync with MongoDB when user is authenticated
  useEffect(() => {
    let isMounted = true;
    if (isAuthenticated) {
      watchlistService
        .getWatchlist()
        .then((data) => {
          if (isMounted && data && Array.isArray(data.watchlist)) {
            const symbolsFromDB = data.watchlist.map((item) => item.symbol);
            if (symbolsFromDB.length > 0) {
              setWatchlistSymbols(symbolsFromDB);
            }
          }
        })
        .catch((err) => {
          console.warn('[TradeX] Watchlist fetch error from backend:', err.formattedMessage || err);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Sync state to localStorage for offline / guest resilience
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(watchlistSymbols));
    } catch (e) {
      console.warn('Could not write watchlist to localStorage:', e);
    }
  }, [watchlistSymbols]);

  const addToWatchlist = async (symbol) => {
    if (!symbol) return;
    const cleanSymbol = symbol.trim().toUpperCase();

    if (watchlistSymbols.includes(cleanSymbol)) return;

    setWatchlistSymbols((prev) => [...prev, cleanSymbol]);

    if (isAuthenticated) {
      const stock = DEMO_STOCKS.find((s) => s.symbol === cleanSymbol);
      try {
        await watchlistService.addToWatchlist(cleanSymbol, stock ? stock.name : cleanSymbol);
      } catch (err) {
        console.warn('[TradeX] Failed to persist watchlist to backend:', err.formattedMessage || err);
      }
    }
  };

  const removeFromWatchlist = async (symbol) => {
    if (!symbol) return;
    const cleanSymbol = symbol.trim().toUpperCase();

    setWatchlistSymbols((prev) => prev.filter((s) => s !== cleanSymbol));

    if (isAuthenticated) {
      try {
        await watchlistService.removeFromWatchlist(cleanSymbol);
      } catch (err) {
        console.warn('[TradeX] Failed to remove watchlist from backend:', err.formattedMessage || err);
      }
    }
  };

  const isInWatchlist = (symbol) => {
    if (!symbol) return false;
    return watchlistSymbols.includes(symbol.trim().toUpperCase());
  };

  const toggleWatchlist = (symbol) => {
    if (isInWatchlist(symbol)) {
      removeFromWatchlist(symbol);
      return false;
    } else {
      addToWatchlist(symbol);
      return true;
    }
  };

  // Enriched list of full stock objects
  const watchlistStocks = watchlistSymbols
    .map((symbol) => DEMO_STOCKS.find((s) => s.symbol === symbol))
    .filter(Boolean);

  return (
    <WatchlistContext.Provider
      value={{
        watchlistSymbols,
        watchlistStocks,
        addToWatchlist,
        removeFromWatchlist,
        isInWatchlist,
        toggleWatchlist,
      }}
    >
      {children}
    </WatchlistContext.Provider>
  );
}

export function useWatchlist() {
  const context = useContext(WatchlistContext);
  if (!context) {
    throw new Error('useWatchlist must be used within a WatchlistProvider');
  }
  return context;
}
