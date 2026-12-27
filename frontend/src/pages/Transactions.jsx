import React, { useState, useEffect } from 'react';
import Card from '../components/Card';
import Table from '../components/Table';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import {
  ReceiptText,
  Search,
  Filter,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { tradingService } from '../services/tradingService';
import { useAuth } from '../context/AuthContext';

export default function Transactions() {
  const { transactions: localTransactions, totalRealizedPnL } = useTrading();
  const { isAuthenticated } = useAuth();

  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'BUY' | 'SELL'
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [backendTxns, setBackendTxns] = useState(null);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [backendStats, setBackendStats] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch paginated transactions from backend when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    setIsLoading(true);

    const params = {
      page,
      limit,
    };
    if (filterType !== 'ALL') params.type = filterType;
    if (query.trim()) params.symbol = query.trim();

    tradingService
      .getTransactions(params)
      .then((data) => {
        if (!isMounted) return;
        setBackendTxns(data.transactions || []);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.totalCount || 0);
        if (data.stats) setBackendStats(data.stats);
      })
      .catch((err) => {
        console.warn('Backend transactions fetch error:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, page, limit, filterType, query]);

  // Fallback to local transactions if not authenticated
  const displayedTransactions = isAuthenticated && backendTxns !== null
    ? backendTxns
    : localTransactions.filter((t) => {
        const sym = t.symbol || '';
        const name = t.companyName || t.name || '';
        const id = t.id || t._id || '';
        const matchesQuery =
          sym.toLowerCase().includes(query.toLowerCase()) ||
          name.toLowerCase().includes(query.toLowerCase()) ||
          id.toLowerCase().includes(query.toLowerCase());
        const matchesType = filterType === 'ALL' || t.type === filterType;
        return matchesQuery && matchesType;
      });

  const totalBuyVolume = backendStats?.totalBuyVolume ??
    localTransactions
      .filter((t) => t.type === 'BUY')
      .reduce((sum, t) => sum + (t.totalAmount || t.total || 0), 0);

  const totalSellVolume = backendStats?.totalSellVolume ??
    localTransactions
      .filter((t) => t.type === 'SELL')
      .reduce((sum, t) => sum + (t.totalAmount || t.total || 0), 0);

  const realizedPnL = backendStats?.totalRealizedPnL ?? totalRealizedPnL ??
    localTransactions
      .filter((t) => t.type === 'SELL')
      .reduce((sum, t) => sum + (t.realizedProfitLoss || 0), 0);

  const columns = [
    {
      title: 'Txn ID',
      dataIndex: 'id',
      render: (val, row) => (
        <span className="font-mono text-slate-500 text-xs font-semibold">
          {val || row._id?.slice(-8) || 'TXN'}
        </span>
      ),
    },
    {
      title: 'Security',
      key: 'symbol',
      render: (_, row) => (
        <div>
          <span className="font-semibold text-slate-900 font-mono text-xs">{row.symbol}</span>
          <span className="text-[11px] text-slate-500 block truncate max-w-[180px]">
            {row.companyName || row.name || row.symbol}
          </span>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      render: (val) => (
        <Badge variant={val === 'BUY' ? 'positive' : 'negative'} size="xs">
          {val}
        </Badge>
      ),
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      align: 'right',
      render: (val) => <span className="font-mono text-slate-800">{val}</span>,
    },
    {
      title: 'Execution Price',
      dataIndex: 'price',
      align: 'right',
      render: (val) => (
        <span className="font-mono text-slate-800">
          ${Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: 'Total Amount',
      dataIndex: 'totalAmount',
      align: 'right',
      render: (val, row) => {
        const amt = val || row.total || (row.quantity * row.price);
        return (
          <span className="font-mono font-semibold text-slate-900">
            ${Number(amt || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: 'Realized P/L',
      dataIndex: 'realizedProfitLoss',
      align: 'right',
      render: (val, row) => {
        if (row.type !== 'SELL') {
          return <span className="text-slate-400 font-mono text-xs">—</span>;
        }
        const pnl = Number(val || 0);
        const isPos = pnl >= 0;
        return (
          <span className={`font-mono text-xs font-semibold ${isPos ? 'text-emerald-700' : 'text-rose-700'}`}>
            {isPos ? '+' : ''}${pnl.toFixed(2)}
          </span>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (val) => (
        <Badge variant="neutral" size="xs">
          {val || 'EXECUTED'}
        </Badge>
      ),
    },
    {
      title: 'Timestamp',
      dataIndex: 'createdAt',
      align: 'right',
      render: (val, row) => {
        const dt = val ? new Date(val).toLocaleString() : row.date || '—';
        return <span className="font-mono text-[11px] text-slate-500">{dt}</span>;
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Transaction History</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit log of all simulated virtual paper trading orders with realized P/L tracking.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-500">
          {isAuthenticated ? `${totalCount || displayedTransactions.length} Total Executed Trades` : `${displayedTransactions.length} Session Trades`}
        </div>
      </div>

      {/* Aggregate Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[11px] font-medium text-slate-500 block">Total Volume Traded</span>
          <span className="text-base font-bold font-mono text-slate-900 mt-0.5 block">
            ${(totalBuyVolume + totalSellVolume).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Combined gross turn</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[11px] font-medium text-slate-500 block">Total Buy Orders</span>
          <span className="text-base font-bold font-mono text-emerald-700 mt-0.5 block">
            ${totalBuyVolume.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Total invested in purchases</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[11px] font-medium text-slate-500 block">Total Sell Proceeds</span>
          <span className="text-base font-bold font-mono text-blue-700 mt-0.5 block">
            ${totalSellVolume.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Total gross proceeds</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[11px] font-medium text-slate-500 block">Total Realized P/L</span>
          <span
            className={`text-base font-bold font-mono mt-0.5 block ${
              realizedPnL >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {realizedPnL >= 0 ? '+' : ''}${realizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">From closed positions</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Symbol (e.g. AAPL, MSFT)..."
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
          />
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto text-xs">
          <span className="text-slate-400 text-[11px] mr-1">Type:</span>
          {['ALL', 'BUY', 'SELL'].map((type) => (
            <button
              key={type}
              onClick={() => {
                setFilterType(type);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                filterType === type
                  ? 'bg-slate-900 text-white font-medium'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <Card>
        {displayedTransactions.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No transactions matched"
            description="No transaction records match your search or filter criteria."
          />
        ) : (
          <>
            <Table
              columns={columns}
              data={displayedTransactions}
              keyExtractor={(t) => t._id || t.id || Math.random().toString()}
            />

            {/* Pagination Controls */}
            {isAuthenticated && totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-600">
                <span>
                  Page {page} of {totalPages} ({totalCount} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    icon={ChevronLeft}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    icon={ChevronRight}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
