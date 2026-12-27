import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Card from '../components/Card';
import Table from '../components/Table';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import PortfolioDoughnutChart from '../components/charts/PortfolioDoughnutChart';
import StockLineChart from '../components/charts/StockLineChart';
import {
  Briefcase,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  RotateCcw,
  PlusCircle,
  MinusCircle,
  PieChart as PieIcon,
  DollarSign,
  ShieldAlert,
} from 'lucide-react';
import { useTrading } from '../context/TradingContext';

export default function Portfolio() {
  const navigate = useNavigate();
  const {
    balance,
    holdings,
    totalInvested,
    currentPortfolioValue,
    totalPnL,
    totalRealizedPnL,
    overallReturnPct,
    totalNetWorth,
    resetTradingAccount,
  } = useTrading();

  // Synthetic portfolio performance curve based on total current value
  const baseline = 100000;
  const samplePerformanceLabels = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Today'];
  const samplePerformanceData = [
    baseline,
    baseline * 0.995,
    baseline * 1.008,
    baseline * 1.012,
    baseline * (1 + (overallReturnPct * 0.007)),
    totalNetWorth,
  ];

  // Allocation percentages
  const holdingsWithAllocation = holdings.map((h) => {
    const allocPct = totalNetWorth > 0 ? ((h.currentVal || (h.quantity * (h.currentPrice || h.avgPrice))) / totalNetWorth) * 100 : 0;
    return {
      ...h,
      allocationPct: allocPct,
    };
  });

  const cashAllocationPct = totalNetWorth > 0 ? (balance / totalNetWorth) * 100 : 0;

  const columns = [
    {
      title: 'Holding / Asset',
      key: 'symbol',
      render: (_, row) => (
        <div>
          <span className="font-semibold text-slate-900 font-mono text-xs">{row.symbol}</span>
          <span className="text-[11px] text-slate-500 block truncate max-w-[160px]">{row.name || row.companyName || row.symbol}</span>
        </div>
      ),
    },
    {
      title: 'Qty',
      dataIndex: 'quantity',
      align: 'right',
      render: (val) => <span className="font-mono text-slate-800 font-medium">{val}</span>,
    },
    {
      title: 'Avg. Buy Price',
      dataIndex: 'avgPrice',
      align: 'right',
      render: (val, row) => {
        const price = val || row.averageBuyPrice || 0;
        return (
          <span className="font-mono text-slate-700">
            ${Number(price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: 'Current LTP',
      dataIndex: 'currentPrice',
      align: 'right',
      render: (val, row) => {
        const price = val || row.avgPrice || row.averageBuyPrice || 0;
        return (
          <span className="font-mono font-semibold text-slate-900">
            ${Number(price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: 'Invested',
      dataIndex: 'investedVal',
      align: 'right',
      render: (val, row) => {
        const invested = val || row.totalInvested || (row.quantity * (row.avgPrice || row.averageBuyPrice || 0));
        return (
          <span className="font-mono text-slate-700">
            ${Number(invested).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: 'Current Value',
      dataIndex: 'currentVal',
      align: 'right',
      render: (val, row) => {
        const current = val || (row.quantity * (row.currentPrice || row.avgPrice || row.averageBuyPrice || 0));
        return (
          <span className="font-mono font-semibold text-slate-900">
            ${Number(current).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: 'Allocation',
      dataIndex: 'allocationPct',
      align: 'right',
      render: (val) => (
        <span className="font-mono text-xs text-slate-600 font-medium">
          {Number(val || 0).toFixed(1)}%
        </span>
      ),
    },
    {
      title: 'Unrealized P/L',
      key: 'pnl',
      align: 'right',
      render: (_, row) => {
        const invested = row.investedVal || row.totalInvested || (row.quantity * (row.avgPrice || 0));
        const current = row.currentVal || (row.quantity * (row.currentPrice || row.avgPrice || 0));
        const pnl = current - invested;
        const returnPct = invested > 0 ? (pnl / invested) * 100 : 0;
        const isPos = pnl >= 0;

        return (
          <div className="font-mono text-right">
            <span className={`font-semibold block ${isPos ? 'text-emerald-700' : 'text-rose-700'}`}>
              {isPos ? '+' : ''}${pnl.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span
              className={`text-[10px] inline-block px-1 py-0.2 rounded font-medium ${
                isPos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}
            >
              {isPos ? '+' : ''}{returnPct.toFixed(2)}%
            </span>
          </div>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => navigate(`/paper-trading?symbol=${row.symbol}&mode=BUY`)}
            title="Buy More Shares"
          >
            <PlusCircle className="w-3.5 h-3.5 text-emerald-600" />
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => navigate(`/paper-trading?symbol=${row.symbol}&mode=SELL`)}
            title="Sell Shares"
          >
            <MinusCircle className="w-3.5 h-3.5 text-rose-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Virtual Portfolio</h1>
            <Badge variant="positive" size="xs">
              USD Capital
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time equity valuation, weighted cost tracking, and simulated asset allocations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={RotateCcw}
            onClick={() => {
              if (window.confirm('Reset virtual trading wallet to $100,000 cash balance?')) {
                resetTradingAccount();
              }
            }}
          >
            Reset
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/paper-trading')}
          >
            New Paper Trade
          </Button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="bg-white border border-slate-200 rounded p-4 grid grid-cols-2 md:grid-cols-6 gap-4 divide-y md:divide-y-0 md:divide-x divide-slate-100">
        <div className="pt-2 md:pt-0">
          <span className="text-[11px] font-medium text-slate-500 block">Total Account Equity</span>
          <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
            ${totalNetWorth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Cash + Securities</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Available Cash</span>
          <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
            ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">{cashAllocationPct.toFixed(1)}% liquid</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Invested Capital</span>
          <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
            ${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Weighted cost basis</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Unrealized P/L</span>
          <span
            className={`text-lg font-bold font-mono mt-0.5 block ${
              totalPnL >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {totalPnL >= 0 ? '+' : ''}${totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">{overallReturnPct >= 0 ? '+' : ''}{overallReturnPct.toFixed(2)}% on open</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Realized P/L</span>
          <span
            className={`text-lg font-bold font-mono mt-0.5 block ${
              totalRealizedPnL >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {totalRealizedPnL >= 0 ? '+' : ''}${totalRealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">From closed sells</span>
        </div>

        <div className="pt-2 md:pt-0 md:pl-4">
          <span className="text-[11px] font-medium text-slate-500 block">Overall Return</span>
          <span
            className={`text-lg font-bold font-mono mt-0.5 block ${
              totalNetWorth >= baseline ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {totalNetWorth >= baseline ? '+' : ''}
            {(((totalNetWorth - baseline) / baseline) * 100).toFixed(2)}%
          </span>
          <span className="text-[10px] text-slate-400">From $100K initial</span>
        </div>
      </div>

      {/* Charts Grid: Asset Allocation Doughnut + Equity Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card
          title="Asset Allocation Breakdown"
          subtitle="Portfolio diversification across securities & liquid cash"
        >
          <div className="py-2">
            <PortfolioDoughnutChart holdings={holdings} cash={balance} height={220} />
          </div>
        </Card>

        <Card
          title="Performance Curve"
          subtitle="Cumulative equity progression over time"
          action={
            <Badge variant={totalNetWorth >= baseline ? 'positive' : 'negative'} size="xs">
              {totalNetWorth >= baseline ? '+' : ''}
              {(((totalNetWorth - baseline) / baseline) * 100).toFixed(2)}% Net
            </Badge>
          }
        >
          <div className="bg-slate-50/50 p-2 rounded border border-slate-100">
            <StockLineChart
              data={samplePerformanceData}
              labels={samplePerformanceLabels}
              isPositive={totalNetWorth >= baseline}
              currency="$"
              height={220}
            />
          </div>
        </Card>
      </div>

      {/* Holdings Table */}
      <Card
        title="Active Holdings"
        subtitle="Individual equity positions held in the virtual paper trading account"
        action={
          <span className="text-xs text-slate-400 font-mono">
            {holdings.length} Securities Held
          </span>
        }
      >
        {holdings.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No active holdings"
            description="You do not own any stocks in your virtual portfolio yet."
            actionLabel="Start Paper Trading"
            onAction={() => navigate('/paper-trading')}
          />
        ) : (
          <Table
            columns={columns}
            data={holdingsWithAllocation}
            keyExtractor={(h) => h.symbol}
            onRowClick={(h) => navigate(`/stocks/${h.symbol}`)}
          />
        )}
      </Card>
    </div>
  );
}
