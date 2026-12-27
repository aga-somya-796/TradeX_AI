import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import {
  Search,
  Bookmark,
  BookmarkCheck,
  TrendingUp,
  ArrowRight,
  Loader2,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { marketService } from '../services/marketService';
import { useWatchlist } from '../context/WatchlistContext';

// Default featured US stocks to show before any search
const FEATURED_SYMBOLS = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'TSLA', 'META'];

export default function Stocks() {
  const navigate = useNavigate();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);

  // Featured quotes for the default view
  const [featuredQuotes, setFeaturedQuotes] = useState({});
  const [featuredLoading, setFeaturedLoading] = useState(true);

  const debounceRef = useRef(null);

  // Load one quote at a time to respect rate limits
  const loadFeaturedQuotes = useCallback(async () => {
    setFeaturedLoading(true);
    const results = {};
    for (const sym of FEATURED_SYMBOLS) {
      try {
        const res = await marketService.getQuote(sym);
        results[sym] = res.data?.data;
      } catch { /* skip symbols that error */ }
      await new Promise((r) => setTimeout(r, 120)); // small delay between requests
    }
    setFeaturedQuotes(results);
    setFeaturedLoading(false);
  }, []);

  useEffect(() => { loadFeaturedQuotes(); }, [loadFeaturedQuotes]);

  // Debounced Finnhub search
  const handleSearch = (value) => {
    setQuery(value);
    clearTimeout(debounceRef.current);
    if (!value.trim() || value.trim().length < 1) {
      setSearchResults([]);
      setSearchError(null);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError(null);
      try {
        const res = await marketService.search(value.trim());
        setSearchResults(res.data?.data || []);
      } catch (err) {
        setSearchError(err.formattedMessage || 'Search failed. Check your Finnhub API key.');
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 400);
  };

  const isSearching = query.trim().length > 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Stock Explorer</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Search US stocks · Live quotes via{' '}
            <span className="font-medium text-indigo-500">Finnhub</span>
          </p>
        </div>
      </div>

      {/* Search bar */}
      <Card>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search AAPL, Apple, NVDA, Microsoft…"
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400 bg-slate-50 font-mono"
          />
          {searchLoading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-500 animate-spin" />
          )}
        </div>

        {/* Search error */}
        {searchError && (
          <div className="mt-3 flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <AlertCircle size={13} />
            {searchError}
          </div>
        )}

        {/* Search results */}
        {isSearching && !searchLoading && searchResults.length === 0 && !searchError && (
          <p className="mt-3 text-center text-sm text-slate-400">No US stocks found for "{query}"</p>
        )}

        {isSearching && searchResults.length > 0 && (
          <div className="mt-3 divide-y divide-slate-100">
            {searchResults.map((result) => (
              <div
                key={result.symbol}
                onClick={() => navigate(`/stocks/${result.symbol}`)}
                className="flex items-center justify-between py-2.5 px-1 cursor-pointer hover:bg-slate-50 rounded-lg transition-colors group"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900">{result.symbol}</span>
                    {result.type && <Badge variant="neutral" size="xs">{result.type}</Badge>}
                  </div>
                  <span className="text-xs text-slate-500 line-clamp-1">{result.description}</span>
                </div>
                <ArrowRight size={14} className="text-slate-300 group-hover:text-indigo-500 transition-colors" />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Featured stocks */}
      {!isSearching && (
        <>
          <div className="flex items-center gap-2">
            <TrendingUp size={16} className="text-indigo-500" />
            <h2 className="text-sm font-bold text-slate-800">Featured US Stocks</h2>
            <span className="text-[10px] text-indigo-500 font-medium">Live · Finnhub</span>
          </div>

          {featuredLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {FEATURED_SYMBOLS.map((sym) => (
                <div key={sym} className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse">
                  <div className="h-4 bg-slate-200 rounded w-16 mb-2" />
                  <div className="h-3 bg-slate-100 rounded w-28 mb-3" />
                  <div className="h-6 bg-slate-200 rounded w-20" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {FEATURED_SYMBOLS.map((sym) => {
                const q = featuredQuotes[sym];
                const pos = q ? q.pctChange >= 0 : true;
                const isSaved = isInWatchlist(sym);

                return (
                  <div
                    key={sym}
                    onClick={() => navigate(`/stocks/${sym}`)}
                    className="bg-white border border-slate-200 rounded-xl p-4 cursor-pointer hover:border-indigo-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono font-bold text-base text-slate-900">{sym}</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleWatchlist(sym); }}
                        className="text-slate-300 hover:text-amber-500 transition-colors"
                        aria-label="Toggle watchlist"
                      >
                        {isSaved ? <BookmarkCheck size={15} className="text-amber-500" /> : <Bookmark size={15} />}
                      </button>
                    </div>

                    {q ? (
                      <>
                        <div className="text-xl font-bold font-mono text-slate-900">
                          ${q.price.toFixed(2)}
                        </div>
                        <div className={`flex items-center gap-1 text-xs font-mono font-semibold mt-1 ${pos ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {pos ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                          {pos ? '+' : ''}{q.change.toFixed(2)} ({pos ? '+' : ''}{q.pctChange.toFixed(2)}%)
                        </div>
                        <div className="mt-2.5 text-[10px] text-slate-400 flex justify-between">
                          <span>O: ${q.open.toFixed(2)}</span>
                          <span>H: ${q.high.toFixed(2)}</span>
                          <span>L: ${q.low.toFixed(2)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="text-sm text-slate-400 italic">Quote unavailable</div>
                    )}

                    <div className="mt-3 flex justify-between items-center">
                      <span className="text-[10px] text-indigo-400 font-medium">Finnhub</span>
                      <ArrowRight size={13} className="text-slate-200 group-hover:text-indigo-400 transition-colors" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {Object.keys(featuredQuotes).length === 0 && !featuredLoading && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-center">
              <AlertCircle size={20} className="text-amber-400 mx-auto mb-2" />
              <p className="text-amber-700 font-medium text-sm">Live quotes not available</p>
              <p className="text-amber-600 text-xs mt-1">
                Add your <span className="font-mono font-semibold">FINNHUB_API_KEY</span> to{' '}
                <span className="font-mono">backend/.env</span> to enable live market data.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
