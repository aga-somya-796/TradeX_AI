import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import Table from '../components/Table';
import {
  ShieldCheck,
  ArrowRightLeft,
  Info,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  ReceiptText,
  RotateCcw,
  Loader2,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { DEMO_STOCKS } from '../data/demoStocks';
import { marketService } from '../services/marketService';
import { useAuth } from '../context/AuthContext';

export default function PaperTrading() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const {
    balance,
    holdings,
    totalInvested,
    currentPortfolioValue,
    totalPnL,
    totalRealizedPnL,
    totalNetWorth,
    buyStock,
    sellStock,
    transactions,
    resetTradingAccount,
    isOrderProcessing,
  } = useTrading();

  // Prefill from query parameters if present (e.g. ?symbol=AAPL&mode=BUY)
  const initialSymbol = searchParams.get('symbol') || DEMO_STOCKS[0].symbol;
  const initialMode = searchParams.get('mode') === 'SELL' ? 'SELL' : 'BUY';

  const [selectedSymbol, setSelectedSymbol] = useState(initialSymbol);
  const [orderType, setOrderType] = useState(initialMode); // 'BUY' or 'SELL'
  const [quantity, setQuantity] = useState(10);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Live price state — fetched from Finnhub via backend when available
  const [liveQuote, setLiveQuote] = useState(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [quoteSource, setQuoteSource] = useState('demo'); // 'finnhub' | 'demo'

  useEffect(() => {
    const s = searchParams.get('symbol');
    const m = searchParams.get('mode');
    if (s && DEMO_STOCKS.some((stk) => stk.symbol === s)) setSelectedSymbol(s);
    if (m === 'SELL' || m === 'BUY') setOrderType(m);
  }, [searchParams]);

  // Fetch real Finnhub quote from backend
  const fetchQuote = useCallback(async (symbol) => {
    setIsLoadingQuote(true);
    try {
      const res = await marketService.getQuote(symbol);
      const q = res.data?.data;
      if (q && typeof q.c === 'number' && q.c > 0) {
        setLiveQuote(q);
        setQuoteSource('finnhub');
      } else {
        setLiveQuote(null);
        setQuoteSource('demo');
      }
    } catch {
      setLiveQuote(null);
      setQuoteSource('demo');
    } finally {
      setIsLoadingQuote(false);
    }
  }, []);

  useEffect(() => {
    fetchQuote(selectedSymbol);
  }, [selectedSymbol, fetchQuote]);

  const currentStock = DEMO_STOCKS.find((s) => s.symbol === selectedSymbol) || DEMO_STOCKS[0];
  const existingHolding = holdings.find((h) => h.symbol === currentStock.symbol);
  const availableSharesToSell = existingHolding ? existingHolding.quantity : 0;

  // Resolved execution price: live quote if valid, fallback to demo stock price
  const currentPrice = liveQuote?.c && liveQuote.c > 0 ? liveQuote.c : currentStock.price;
  const priceChange = liveQuote?.d ?? currentStock.change;
  const priceChangePct = liveQuote?.dp ?? currentStock.pctChange;

  const qty = parseInt(quantity, 10) || 0;
  const totalOrderValue = Number((qty * currentPrice).toFixed(2));

  // Validation
  const isBuy = orderType === 'BUY';
  let validationError = null;

  if (qty <= 0) {
    validationError = 'Quantity must be at least 1 share.';
  } else if (!Number.isInteger(Number(quantity))) {
    validationError = 'Quantity must be a whole integer.';
  } else if (isBuy && totalOrderValue > balance) {
    validationError = `Insufficient virtual cash. Required $${totalOrderValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, available $${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;
  } else if (!isBuy && qty > availableSharesToSell) {
    validationError = `Insufficient holdings. You own ${availableSharesToSell} shares of ${currentStock.symbol}.`;
  }

  const handleConfirmOrder = async () => {
    if (validationError || isSubmitting || isOrderProcessing) return;

    setIsSubmitting(true);
    try {
      let res;
      if (isBuy) {
        res = await buyStock({
          symbol: currentStock.symbol,
          name: currentStock.name,
          quantity: qty,
          price: currentPrice,
        });
      } else {
        res = await sellStock({
          symbol: currentStock.symbol,
          name: currentStock.name,
          quantity: qty,
          price: currentPrice,
        });
      }
      if (res && res.success) {
        setIsConfirmModalOpen(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const recentTxnColumns = [
    {
      title: 'Txn ID',
      dataIndex: 'id',
      render: (val, row) => (
        <span className="font-mono text-slate-500 text-[11px] font-semibold">
          {val || row._id?.slice(-8) || 'TXN'}
        </span>
      ),
    },
    {
      title: 'Symbol',
      dataIndex: 'symbol',
      render: (val) => <span className="font-mono font-bold text-slate-900">{val}</span>,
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
      title: 'Price',
      dataIndex: 'price',
      align: 'right',
      render: (val) => <span className="font-mono text-slate-800">${Number(val || 0).toFixed(2)}</span>,
    },
    {
      title: 'Total Value',
      dataIndex: 'totalAmount',
      align: 'right',
      render: (val, row) => {
        const total = val || row.total || (row.quantity * row.price);
        return (
          <span className="font-mono font-semibold text-slate-900">
            ${Number(total || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: 'Timestamp',
      dataIndex: 'createdAt',
      align: 'right',
      render: (val, row) => {
        const d = val ? new Date(val).toLocaleString() : row.date || 'Just now';
        return <span className="font-mono text-[11px] text-slate-400">{d}</span>;
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Virtual Paper Trading Terminal
            </h1>
            <Badge variant="positive" size="xs">
              Zero Risk Simulation
            </Badge>
            {quoteSource === 'finnhub' ? (
              <Badge variant="info" size="xs">
                Live Finnhub Quote
              </Badge>
            ) : (
              <Badge variant="neutral" size="xs">
                Demo Quote
              </Badge>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Test and refine real-market stock strategies with simulated execution @ live Finnhub quotes.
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
            Reset Wallet
          </Button>
        </div>
      </div>

      {/* Virtual Wallet Summary Strip */}
      <div className="bg-white border border-slate-200 rounded p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
        <div>
          <span className="text-[11px] font-medium text-slate-500 block">Virtual Cash Balance</span>
          <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
            ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-emerald-700">Liquid buying power</span>
        </div>

        <div className="sm:pl-4 pt-2 sm:pt-0">
          <span className="text-[11px] font-medium text-slate-500 block">Total Portfolio Value</span>
          <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
            ${currentPortfolioValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Marked to market</span>
        </div>

        <div className="sm:pl-4 pt-2 sm:pt-0">
          <span className="text-[11px] font-medium text-slate-500 block">Invested Capital</span>
          <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
            ${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-[10px] text-slate-400">Weighted cost basis</span>
        </div>

        <div className="sm:pl-4 pt-2 sm:pt-0">
          <span className="text-[11px] font-medium text-slate-500 block">Account Equity</span>
          <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
            ${totalNetWorth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className={`text-[10px] font-medium ${totalPnL >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            Unrealized: {totalPnL >= 0 ? '+' : ''}${totalPnL.toFixed(2)} | Realized: ${totalRealizedPnL.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Main Trading Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2 Cols: Order Form & Security Quote */}
        <div className="lg:col-span-2 space-y-4">
          <Card title="Order Entry Terminal" subtitle="Execute Market-Order Paper Transactions">
            {/* Order Direction Tabs (BUY / SELL) */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded mb-4">
              <button
                type="button"
                onClick={() => setOrderType('BUY')}
                className={`py-2 text-xs font-semibold rounded transition-colors ${
                  orderType === 'BUY'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                BUY (Long)
              </button>
              <button
                type="button"
                onClick={() => setOrderType('SELL')}
                className={`py-2 text-xs font-semibold rounded transition-colors ${
                  orderType === 'SELL'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                SELL (Exit Holding)
              </button>
            </div>

            {/* Asset Selector */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-600 font-medium block mb-1">
                  Select Stock Asset:
                </label>
                <select
                  value={selectedSymbol}
                  onChange={(e) => setSelectedSymbol(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-3 py-2 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:border-slate-500"
                >
                  {DEMO_STOCKS.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.symbol} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Selected Stock Live Quote Card */}
              <div className="p-3 bg-slate-50 rounded border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 font-mono text-sm">
                      {currentStock.symbol}
                    </span>
                    {isLoadingQuote ? (
                      <Loader2 className="w-3 h-3 text-slate-400 animate-spin" />
                    ) : quoteSource === 'finnhub' ? (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-sans font-medium flex items-center gap-1">
                        <Zap className="w-2.5 h-2.5" /> Finnhub Quote
                      </span>
                    ) : (
                      <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-sans font-medium">
                        Reference Quote
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-0.5">{currentStock.name}</span>
                </div>
                <div className="text-right">
                  <span className="font-bold font-mono text-base text-slate-900 block">
                    ${currentPrice.toFixed(2)}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      priceChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {priceChange >= 0 ? '+' : ''}
                    {Number(priceChange).toFixed(2)} ({priceChangePct >= 0 ? '+' : ''}{Number(priceChangePct).toFixed(2)}%)
                  </span>
                </div>
              </div>

              {/* Quantity Input */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-slate-600 font-medium">Quantity (Number of Shares):</label>
                  {orderType === 'SELL' && (
                    <span className="text-[11px] text-slate-500 font-mono">
                      Available: {availableSharesToSell} shares
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-3 py-2 font-mono text-sm text-slate-900 focus:outline-none focus:border-slate-500"
                />

                {/* Quick Quantity Buttons */}
                <div className="flex gap-1.5 mt-1.5">
                  {[5, 10, 25, 50, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuantity(preset)}
                      className="px-2 py-0.5 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded transition-colors"
                    >
                      +{preset}
                    </button>
                  ))}
                  {orderType === 'SELL' && availableSharesToSell > 0 && (
                    <button
                      type="button"
                      onClick={() => setQuantity(availableSharesToSell)}
                      className="px-2 py-0.5 text-[11px] font-mono bg-slate-900 text-white rounded transition-colors ml-auto"
                    >
                      Sell All ({availableSharesToSell})
                    </button>
                  )}
                </div>
              </div>

              {/* Validation Warning Alert */}
              {validationError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Submit Button */}
              <div className="pt-2">
                <Button
                  variant={isBuy ? 'success' : 'danger'}
                  size="md"
                  className="w-full text-sm font-semibold"
                  disabled={Boolean(validationError) || isSubmitting || isOrderProcessing}
                  onClick={() => setIsConfirmModalOpen(true)}
                >
                  {isSubmitting || isOrderProcessing ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Processing Order...
                    </span>
                  ) : (
                    `Review ${orderType} Order ($${totalOrderValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
                  )}
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {/* Right 1 Col: Order Summary & Execution Rules */}
        <div className="space-y-4">
          <Card title="Order Summary Preview" subtitle="Estimated simulated breakdown">
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-sans">Order Type:</span>
                <Badge variant={isBuy ? 'positive' : 'negative'} size="xs">
                  {orderType} (Market)
                </Badge>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-sans">Asset:</span>
                <span className="font-semibold text-slate-900">{currentStock.symbol}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-sans">Execution Price:</span>
                <span className="text-slate-900">${currentPrice.toFixed(2)}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-sans">Quantity:</span>
                <span className="text-slate-900">{qty} Shares</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-sans">Brokerage & Fees:</span>
                <span className="text-emerald-700">$0.00 (Zero-Fee Simulation)</span>
              </div>

              <div className="flex justify-between py-1.5 pt-2 text-sm font-bold border-t border-slate-200">
                <span className="text-slate-900 font-sans">Total Order Value:</span>
                <span className="text-slate-900">
                  ${totalOrderValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="mt-3 p-2.5 bg-slate-50 rounded border border-slate-200 text-[11px] text-slate-500 leading-relaxed">
              <span className="font-semibold block text-slate-700 mb-0.5">Execution Rule</span>
              Orders are executed virtually in TradeX AI against live market quotes without real financial transactions. Each order uses weighted average cost tracking and atomic MongoDB updates.
            </div>
          </Card>
        </div>
      </div>

      {/* Recent Ledger History */}
      <Card
        title="Recent Paper Trades"
        subtitle="Chronological transaction audit ledger"
        action={
          <Link
            to="/transactions"
            className="text-xs text-blue-600 hover:text-blue-800 font-medium"
          >
            All Transactions →
          </Link>
        }
      >
        {transactions.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 italic">
            No virtual trades have been placed yet.
          </div>
        ) : (
          <Table
            columns={recentTxnColumns}
            data={transactions.slice(0, 5)}
            keyExtractor={(t) => t.id || t._id || Math.random().toString()}
          />
        )}
      </Card>

      {/* Confirmation Modal */}
      <Modal
        isOpen={isConfirmModalOpen}
        onClose={() => !isSubmitting && setIsConfirmModalOpen(false)}
        title={`Confirm ${orderType} Order`}
        subtitle={`${currentStock.symbol} — ${currentStock.name}`}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setIsConfirmModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant={isBuy ? 'success' : 'danger'}
              size="sm"
              disabled={isSubmitting || isOrderProcessing}
              onClick={handleConfirmOrder}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Executing...
                </span>
              ) : (
                `Execute ${orderType}`
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Please confirm your simulated trade order details:
          </p>

          <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1.5 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">Action:</span>
              <span className="font-bold">{orderType} {qty} Shares</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Asset:</span>
              <span>{currentStock.symbol} ({currentStock.name})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Execution Price:</span>
              <span>${currentPrice.toFixed(2)} {quoteSource === 'finnhub' ? '(Finnhub)' : '(Demo)'}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-900">
              <span>Order Total:</span>
              <span>${totalOrderValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 italic">
            Note: This order will update your virtual portfolio balance and record an audit log in your transaction history with idempotency protection.
          </div>
        </div>
      </Modal>
    </div>
  );
}
