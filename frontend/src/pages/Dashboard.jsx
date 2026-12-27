import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Card from '../components/Card';
import Table from '../components/Table';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import StockLineChart from '../components/charts/StockLineChart';
import MarketStatusBadge from '../components/market/MarketStatusBadge';
import { marketService } from '../services/marketService';
import {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
  ArrowRight,
  Wallet,
  PieChart,
  RefreshCw,
  Plus,
  Newspaper,
  ExternalLink
} from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { useWatchlist } from '../context/WatchlistContext';
import { stockService } from '../services/stockService';
import { TIMEFRAME_LABELS } from '../data/demoMarketData';

export default function Dashboard() {
  const navigate = useNavigate();
  const { balance, totalInvested, currentPortfolioValue, totalPnL, overallReturnPct, transactions } = useTrading();
  const { watchlistStocks } = useWatchlist();

  const indices = stockService.getIndices();
  const topGainers = stockService.getTopGainers(3);
  const topLosers = stockService.getTopLosers(3);

  const [selectedIndex, setSelectedIndex] = useState(indices[0]);
  const [timeframe, setTimeframe] = useState('1D');
  const [marketNews, setMarketNews] = useState([]);

  useEffect(() => {
    marketService.getMarketNews('general')
      .then((res) => setMarketNews(res.data?.data || []))
      .catch(() => {});
  }, []);

  const chartSeries = selectedIndex.history[timeframe] || [100, 102, 101, 103, 104];
  const chartLabels = TIMEFRAME_LABELS[timeframe] || [];
  const isIndexPositive = selectedIndex.isPositive;

  // Watchlist table columns
  const watchlistColumns = [
    {
      title: 'Company',
      key: 'name',
      render: (_, row) => (
        <div>
          <span className="font-semibold text-slate-900 block font-mono text-xs">{row.symbol}</span>
          <span className="text-[11px] text-slate-500 truncate max-w-[120px] sm:max-w-[180px] block">
            {row.name}
          </span>
        </div>
      ),
    },
    {
      title: 'Price',
      dataIndex: 'price',
      align: 'right',
      render: (val, row) => (
        <span className="font-mono font-semibold text-slate-900">
          ${Number(val).toFixed(2)}
        </span>
      ),
    },
    {
      title: 'Change',
      key: 'pctChange',
      align: 'right',
      render: (_, row) => {
        const isPos = row.pctChange >= 0;
        return (
          <span
            className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-medium px-1.5 py-0.5 rounded ${
              isPos
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {isPos ? '+' : ''}
            {row.pctChange.toFixed(2)}%
          </span>
        );
      },
    },
    {
      title: 'Action',
      key: 'action',
      align: 'right',
      render: (_, row) => (
        <Button
          variant="outline"
          size="xs"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/stocks/${row.symbol}`);
          }}
        >
          Trade
        </Button>
      ),
    },
  ];

  // Recent transactions table columns
  const recentTxnColumns = [
    {
      title: 'Stock',
      key: 'stock',
      render: (_, row) => (
        <div>
          <span className="font-semibold text-slate-900 font-mono text-xs">{row.symbol}</span>
          <span className="text-[11px] text-slate-500 block truncate max-w-[100px]">{row.name}</span>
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
      title: 'Qty',
      dataIndex: 'quantity',
      align: 'right',
      render: (val) => <span className="font-mono text-slate-700">{val}</span>,
    },
    {
      title: 'Price',
      dataIndex: 'price',
      align: 'right',
      render: (val) => (
        <span className="font-mono font-medium text-slate-900">
          ${Number(val).toFixed(2)}
        </span>
      ),
    },
    {
      title: 'Date',
      dataIndex: 'date',
      align: 'right',
      render: (val) => <span className="font-mono text-[11px] text-slate-500">{val ? val.substring(5, 16) : '—'}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Market Overview</h1>
            <Badge variant="neutral" size="xs">
              US Market (USD)
            </Badge>
            <MarketStatusBadge />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time market insights via <span className="text-indigo-600 font-medium">Finnhub</span> and historical data via <span className="text-indigo-600 font-medium">Yahoo Finance</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => window.location.reload()}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Layers}
            onClick={() => navigate('/paper-trading')}
          >
            Trade Station
          </Button>
        </div>
      </div>

      {/* Market Summary Indices (Clearly labelled as Demo Benchmarks) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Market Benchmark Indices</span>
          <span className="text-[10px] font-mono bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded">
            DEMO BENCHMARK DATA · NOT LIVE FEED
          </span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {indices.map((idx) => {
            const isSelected = selectedIndex.symbol === idx.symbol;
            const isPos = idx.isPositive;
            return (
              <div
                key={idx.symbol}
                onClick={() => setSelectedIndex(idx)}
                className={`p-3.5 rounded border transition-all cursor-pointer bg-white ${
                  isSelected
                    ? 'border-slate-800 ring-1 ring-slate-800 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 tracking-wide uppercase">
                    {idx.name}
                  </span>
                  <span className="text-[9px] font-mono text-slate-400 bg-slate-100 px-1 py-0.2 rounded border border-slate-200">
                    DEMO
                  </span>
                </div>
                <div className="text-base font-bold font-mono text-slate-900 mt-1">
                  {idx.value}
                </div>
                <div className="flex items-center justify-between mt-1 pt-1.5 border-t border-slate-100 text-xs">
                  <span className="font-mono text-slate-600 text-[11px]">{idx.change}</span>
                  <span
                    className={`inline-flex items-center font-mono font-medium text-[11px] ${
                      isPos ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {isPos ? (
                      <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
                    )}
                    {idx.pctChange}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Portfolio Summary Strip */}
      <div className="bg-white border border-slate-200 rounded p-4 grid grid-cols-2 md:grid-cols-5 gap-4 divide-y md:divide-y-0 md:divide-x divide-slate-100">
        <div className="pt-2 md:pt-0">
          <span className="text-[11px] font-medium text-slate-500 block">Total Portfolio Value</span>
          <span className="text-base font-bold font-mono text-slate-900 mt-0.5 block">
            ${currentPortfolioValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Equity holdings at market</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Available Virtual Balance</span>
          <span className="text-base font-bold font-mono text-slate-900 mt-0.5 block">
            ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Cash ready to trade</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Total Investment</span>
          <span className="text-base font-bold font-mono text-slate-900 mt-0.5 block">
            ${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Cost basis</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Total Profit / Loss</span>
          <span
            className={`text-base font-bold font-mono mt-0.5 block ${
              totalPnL >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {totalPnL >= 0 ? '+' : ''}${totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Unrealized returns</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4 col-span-2 md:col-span-1">
          <span className="text-[11px] font-medium text-slate-500 block">Overall Return</span>
          <span
            className={`text-base font-bold font-mono mt-0.5 block ${
              overallReturnPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {overallReturnPct >= 0 ? '+' : ''}{overallReturnPct.toFixed(2)}%
          </span>
          <Link to="/portfolio" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5 mt-0.5">
            Full Portfolio <ArrowRight className="w-2.5 h-2.5" />
          </Link>
        </div>
      </div>

      {/* Main Grid: Interactive Chart.js Market Chart + Top Movers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2 Cols: Chart.js Market Chart */}
        <div className="lg:col-span-2">
          <Card
            title={`${selectedIndex.name} (${selectedIndex.symbol})`}
            subtitle="Demo Benchmark Index History · Educational Reference"
            action={
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-200">
                {['1D', '1W', '1M', '3M', '6M', '1Y'].map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setTimeframe(tf)}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors ${
                      timeframe === tf
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            }
          >
            <div className="flex items-baseline justify-between mb-3">
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold font-mono text-slate-900">
                  {selectedIndex.value}
                </span>
                <span
                  className={`font-mono text-xs font-semibold px-2 py-0.5 rounded ${
                    isIndexPositive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {selectedIndex.change} ({selectedIndex.pctChange})
                </span>
              </div>
              <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                Timeframe: {timeframe}
              </span>
            </div>

            {/* Chart.js Line Chart */}
            <div className="w-full bg-slate-50/50 p-2 rounded border border-slate-100">
              <StockLineChart
                data={chartSeries}
                labels={chartLabels}
                isPositive={isIndexPositive}
                currency=""
                height={230}
              />
            </div>

            <div className="mt-3 text-[11px] text-slate-400 text-center font-mono">
              Demo index ticks rendered via Chart.js | Historical intervals simulated for Part 2
            </div>
          </Card>
        </div>

        {/* Right 1 Col: Top Gainers and Losers */}
        <div className="space-y-4">
          {/* Top Gainers */}
          <Card
            title="Top Gainers"
            subtitle="Today's high-momentum leaders"
            action={<TrendingUp className="w-4 h-4 text-emerald-600" />}
          >
            <div className="divide-y divide-slate-100 text-xs">
              {topGainers.map((s) => (
                <div
                  key={s.symbol}
                  onClick={() => navigate(`/stocks/${s.symbol}`)}
                  className="py-2 flex items-center justify-between cursor-pointer hover:bg-slate-50 px-1 rounded transition-colors"
                >
                  <div>
                    <span className="font-semibold text-slate-900 font-mono block">{s.symbol}</span>
                    <span className="text-[11px] text-slate-400 block truncate max-w-[120px]">
                      {s.name}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-medium text-slate-900 block">
                      ₹{s.price.toFixed(2)}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-emerald-700">
                      +{s.pctChange.toFixed(2)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Top Losers */}
          <Card
            title="Top Losers"
            subtitle="Today's lagging securities"
            action={<TrendingDown className="w-4 h-4 text-rose-600" />}
          >
            <div className="divide-y divide-slate-100 text-xs">
              {topLosers.map((s) => (
                <div
                  key={s.symbol}
                  onClick={() => navigate(`/stocks/${s.symbol}`)}
                  className="py-2 flex items-center justify-between cursor-pointer hover:bg-slate-50 px-1 rounded transition-colors"
                >
                  <div>
                    <span className="font-semibold text-slate-900 font-mono block">{s.symbol}</span>
                    <span className="text-[11px] text-slate-400 block truncate max-w-[120px]">
                      {s.name}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-medium text-slate-900 block">
                      ₹{s.price.toFixed(2)}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-rose-700">
                      {s.pctChange.toFixed(2)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Bottom Grid: Watchlist Preview + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Watchlist Preview */}
        <Card
          title="Watchlist Preview"
          subtitle="Quick view of monitored assets"
          action={
            <Link
              to="/watchlist"
              className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
            >
              View All ({watchlistStocks.length}) <ArrowRight className="w-3 h-3" />
            </Link>
          }
        >
          {watchlistStocks.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Your watchlist is empty.{' '}
              <Link to="/stocks" className="text-blue-600 underline">
                Explore stocks
              </Link>
            </div>
          ) : (
            <Table
              columns={watchlistColumns}
              data={watchlistStocks.slice(0, 4)}
              keyExtractor={(s) => s.symbol}
              onRowClick={(s) => navigate(`/stocks/${s.symbol}`)}
            />
          )}
        </Card>

        {/* Recent Transactions */}
        <Card
          title="Recent Transactions"
          subtitle="Simulated order ledger"
          action={
            <Link
              to="/transactions"
              className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
            >
              Full Ledger ({transactions.length}) <ArrowRight className="w-3 h-3" />
            </Link>
          }
        >
          {transactions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No transactions executed yet.{' '}
              <Link to="/paper-trading" className="text-blue-600 underline">
                Place your first paper trade
              </Link>
            </div>
          ) : (
            <Table
              columns={recentTxnColumns}
              data={transactions.slice(0, 4)}
              keyExtractor={(t) => t.id}
            />
          )}
        </Card>
      </div>

      {/* Latest Market News (Finnhub) */}
      <Card
        title="Latest Market News"
        subtitle={
          <span className="text-[11px] text-slate-400">
            Real-time feed provided by <span className="font-medium text-indigo-500">Finnhub API</span>
          </span>
        }
        action={<Newspaper className="w-4 h-4 text-slate-400" />}
      >
        {marketNews.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Market news will appear here once connected to Finnhub.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {marketNews.slice(0, 6).map((item, i) => (
              <a
                key={item.id || i}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-slate-50/70 transition-all flex flex-col justify-between group"
              >
                <div>
                  {item.image && (
                    <img
                      src={item.image}
                      alt=""
                      className="w-full h-28 object-cover rounded-md mb-2 bg-slate-100"
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                  )}
                  <h4 className="text-xs font-semibold text-slate-800 group-hover:text-indigo-600 line-clamp-2 transition-colors">
                    {item.headline}
                  </h4>
                  {item.summary && (
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                      {item.summary}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-400">
                  <span>{item.source}</span>
                  <span className="flex items-center gap-0.5 text-indigo-500 group-hover:underline">
                    Read <ExternalLink className="w-2.5 h-2.5" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
