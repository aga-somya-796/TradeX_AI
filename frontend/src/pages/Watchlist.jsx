import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Card from '../components/Card';
import Table from '../components/Table';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import {
  Bookmark,
  Trash2,
  Search,
  TrendingUp,
  ArrowRight,
  Plus
} from 'lucide-react';
import { useWatchlist } from '../context/WatchlistContext';

export default function Watchlist() {
  const navigate = useNavigate();
  const { watchlistStocks, removeFromWatchlist } = useWatchlist();

  const [query, setQuery] = useState('');

  const filteredStocks = watchlistStocks.filter(
    (s) =>
      s.symbol.toLowerCase().includes(query.toLowerCase()) ||
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.sector.toLowerCase().includes(query.toLowerCase())
  );

  const columns = [
    {
      title: 'Symbol / Company',
      key: 'symbol',
      render: (_, row) => (
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-900 font-mono text-xs">{row.symbol}</span>
            <Badge variant="neutral" size="xs">
              {row.exchange}
            </Badge>
          </div>
          <span className="text-[11px] text-slate-500 block truncate max-w-[200px]">{row.name}</span>
        </div>
      ),
    },
    {
      title: 'Sector',
      dataIndex: 'sector',
      render: (val) => <span className="text-slate-600 text-xs">{val}</span>,
    },
    {
      title: 'Price (LTP)',
      dataIndex: 'price',
      align: 'right',
      render: (val) => (
        <span className="font-mono font-semibold text-slate-900">
          ₹{val.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: 'Change',
      key: 'change',
      align: 'right',
      render: (_, row) => {
        const isPos = row.change >= 0;
        return (
          <span className={`font-mono text-xs font-medium ${isPos ? 'text-emerald-700' : 'text-rose-700'}`}>
            {isPos ? '+' : ''}{row.change.toFixed(2)}
          </span>
        );
      },
    },
    {
      title: '% Change',
      key: 'pctChange',
      align: 'right',
      render: (_, row) => {
        const isPos = row.pctChange >= 0;
        return (
          <span
            className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-mono font-medium ${
              isPos
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {isPos ? '+' : ''}{row.pctChange.toFixed(2)}%
          </span>
        );
      },
    },
    {
      title: '52W High / Low',
      key: '52w',
      align: 'right',
      render: (_, row) => (
        <div className="text-[11px] font-mono text-slate-500">
          <span>₹{row.week52High.toFixed(0)}</span> / <span className="text-slate-400">₹{row.week52Low.toFixed(0)}</span>
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="xs"
            onClick={() => navigate(`/stocks/${row.symbol}`)}
          >
            Details
          </Button>
          <button
            type="button"
            onClick={() => removeFromWatchlist(row.symbol)}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
            title="Remove from Watchlist"
            aria-label="Remove from Watchlist"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Custom Watchlist</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Personalized equity monitoring list saved in local browser storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => navigate('/stocks')}
          >
            Explore More Stocks
          </Button>
        </div>
      </div>

      {/* Search Toolbar */}
      {watchlistStocks.length > 0 && (
        <div className="bg-white border border-slate-200 rounded p-3 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search in your watchlist..."
              className="w-full text-xs pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {filteredStocks.length} of {watchlistStocks.length} Saved
          </span>
        </div>
      )}

      {/* Watchlist Table / Empty State */}
      <Card>
        {watchlistStocks.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Your Watchlist is empty"
            description="You haven't bookmarked any stocks yet. Browse the stocks explorer to track Indian market leaders."
            actionLabel="Discover Stocks"
            onAction={() => navigate('/stocks')}
          />
        ) : filteredStocks.length === 0 ? (
          <EmptyState
            title="No matching symbols"
            description={`No bookmarked stocks found matching "${query}".`}
            actionLabel="Clear Filter"
            onAction={() => setQuery('')}
          />
        ) : (
          <Table
            columns={columns}
            data={filteredStocks}
            keyExtractor={(s) => s.symbol}
            onRowClick={(s) => navigate(`/stocks/${s.symbol}`)}
          />
        )}
      </Card>
    </div>
  );
}

