import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import {
  Bookmark,
  BookmarkCheck,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  BrainCircuit,
  Info,
  RefreshCw,
  Globe,
  TrendingUp,
  Loader2,
  AlertCircle,
  Newspaper,
  CheckCircle,
} from 'lucide-react';
import { useWatchlist } from '../context/WatchlistContext';
import { useTrading } from '../context/TradingContext';
import { marketService } from '../services/marketService';
import { requestAnalysis } from '../services/analysisService';
import { mlService } from '../services/mlService';
import { xgboostService } from '../services/xgboostService';
import { lstmService } from '../services/lstmService';
import AnalyzeStockDialog from '../components/market/AnalyzeStockDialog';
import DownloadStatusPanel from '../components/market/DownloadStatusPanel';
import HistoricalChart from '../components/market/HistoricalChart';

// ─────────────────────────────────────────────────────────────────────────────
// Helper components
// ─────────────────────────────────────────────────────────────────────────────

function DataSourceLabel({ label, source }) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
      {label && <span className="text-slate-500">{label}</span>}
      {label && source && <span>·</span>}
      {source && <span className="font-medium text-indigo-500">{source}</span>}
    </span>
  );
}

function QuoteStat({ label, value, mono = true }) {
  return (
    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
      <span className="text-[10px] text-slate-400 block mb-0.5">{label}</span>
      <span className={`font-semibold text-slate-800 text-sm ${mono ? 'font-mono' : ''}`}>
        {value ?? '—'}
      </span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export default function StockDetails() {
  const { symbol } = useParams();
  const navigate = useNavigate();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const { balance, buyStock, sellStock, holdings } = useTrading();

  const cleanSymbol = (symbol || '').trim().toUpperCase();

  // ── Live Finnhub data ──────────────────────────────────────────
  const [quote, setQuote] = useState(null);
  const [profile, setProfile] = useState(null);
  const [news, setNews] = useState([]);
  const [peers, setPeers] = useState([]);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteError, setQuoteError] = useState(null);

  // ── Paper trading modal ────────────────────────────────────────
  const [tradeModal, setTradeModal] = useState({ open: false, type: 'BUY' });
  const [quantity, setQuantity] = useState(5);

  // ── Analyze / Download state ───────────────────────────────────
  const [analyzeDialog, setAnalyzeDialog] = useState(false);
  const [analyzeLoading, setAnalyzeLoading] = useState(false);
  const [activeJobId, setActiveJobId] = useState(null);
  const [downloadDone, setDownloadDone] = useState(false);

  // ── AI Model Status & Predictions ─────────────────────────────
  const [aiLoading, setAiLoading] = useState(false);
  const [aiData, setAiData] = useState(null);

  const checkAIModels = useCallback(async () => {
    if (!cleanSymbol) return;
    setAiLoading(true);
    try {
      const prepRes = await mlService.getPreprocessingStatus(cleanSymbol);
      const isPrep = prepRes?.job_status === 'completed';

      if (!isPrep) {
        setAiData({ isPreprocessed: false, isTrained: false });
        return;
      }

      const [xgbRes, hybRes] = await Promise.allSettled([
        xgboostService.predict(cleanSymbol),
        lstmService.predictHybrid(cleanSymbol, '1d'),
      ]);

      const xgbPred = xgbRes.status === 'fulfilled' && xgbRes.value?.status === 'success' ? xgbRes.value : null;
      const hybPred = hybRes.status === 'fulfilled' && hybRes.value?.status === 'success' ? hybRes.value : null;

      setAiData({
        isPreprocessed: true,
        isTrained: Boolean(xgbPred || hybPred),
        xgbPrediction: xgbPred,
        hybridPrediction: hybPred,
      });
    } catch {
      setAiData({ isPreprocessed: false, isTrained: false });
    } finally {
      setAiLoading(false);
    }
  }, [cleanSymbol]);

  // ── Data loading ───────────────────────────────────────────────
  const loadQuote = useCallback(async () => {
    if (!cleanSymbol) return;
    setQuoteLoading(true);
    setQuoteError(null);
    try {
      const [qRes, pRes] = await Promise.allSettled([
        marketService.getQuote(cleanSymbol),
        marketService.getProfile(cleanSymbol),
      ]);
      if (qRes.status === 'fulfilled') setQuote(qRes.value.data?.data);
      else setQuoteError(qRes.reason?.formattedMessage || 'Failed to load quote.');
      if (pRes.status === 'fulfilled') setProfile(pRes.value.data?.data);
    } catch {
      setQuoteError('Could not load market data.');
    } finally {
      setQuoteLoading(false);
    }
  }, [cleanSymbol]);

  const loadNews = useCallback(async () => {
    if (!cleanSymbol) return;
    try {
      const res = await marketService.getCompanyNews(cleanSymbol);
      setNews(res.data?.data || []);
    } catch { /* silently skip */ }
  }, [cleanSymbol]);

  const loadPeers = useCallback(async () => {
    if (!cleanSymbol) return;
    try {
      const res = await marketService.getPeers(cleanSymbol);
      setPeers(res.data?.data || []);
    } catch { /* silently skip */ }
  }, [cleanSymbol]);

  useEffect(() => {
    loadQuote();
    loadNews();
    loadPeers();
    checkAIModels();
  }, [loadQuote, loadNews, loadPeers, checkAIModels]);

  // ── Watchlist ──────────────────────────────────────────────────
  const isSaved = isInWatchlist(cleanSymbol);

  // ── Holdings ───────────────────────────────────────────────────
  const existingHolding = holdings.find((h) => h.symbol === cleanSymbol);
  const userHeldQuantity = existingHolding ? existingHolding.quantity : 0;

  // ── Derived price values ───────────────────────────────────────
  const currentPrice = quote?.price ?? null;
  const isPos = (quote?.pctChange ?? 0) >= 0;
  const estimatedOrderValue = (parseInt(quantity, 10) || 0) * (currentPrice || 0);

  // ── Trade execution ────────────────────────────────────────────
  const handleExecuteTrade = () => {
    if (!currentPrice) return;
    const opts = { symbol: cleanSymbol, name: profile?.name || cleanSymbol, quantity, price: currentPrice };
    const res = tradeModal.type === 'BUY' ? buyStock(opts) : sellStock(opts);
    if (res?.success) setTradeModal({ open: false, type: 'BUY' });
  };

  // ── Analyze stock ──────────────────────────────────────────────
  const handleConfirmAnalyze = async () => {
    setAnalyzeLoading(true);
    try {
      const res = await requestAnalysis({ symbol: cleanSymbol, years: 10, interval: '1d' });
      const { jobId, status } = res.data;
      if (status === 'ready' || status === 'partial') {
        setDownloadDone(true);
        setActiveJobId(jobId);
      } else {
        setActiveJobId(jobId);
      }
      setAnalyzeDialog(false);
    } catch (err) {
      alert(err.formattedMessage || 'Failed to start analysis. Make sure you are logged in.');
    } finally {
      setAnalyzeLoading(false);
    }
  };

  const handleDownloadReady = (job) => {
    setDownloadDone(true);
    checkAIModels();
    // Notify HistoricalChart to reload
    window.dispatchEvent(new CustomEvent('historicalDataReady', { detail: { symbol: cleanSymbol } }));
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Back breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/stocks" className="hover:text-slate-900 inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Stocks Explorer
        </Link>
        <span>/</span>
        <span className="font-mono text-slate-800 font-semibold">{cleanSymbol}</span>
      </div>

      {/* ── Header Strip ── */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex-1">
          {profile?.logo && (
            <img src={profile.logo} alt={profile.name} className="w-10 h-10 rounded-lg mb-2 object-contain bg-slate-50 border border-slate-200 p-1" />
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold font-mono tracking-tight text-slate-900">{cleanSymbol}</h1>
            {profile?.exchange && <Badge variant="neutral" size="sm">{profile.exchange}</Badge>}
            {profile?.industry && <Badge variant="info" size="sm">{profile.industry}</Badge>}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{profile?.name || cleanSymbol}</p>
          {profile?.website && (
            <a href={profile.website} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10px] text-indigo-500 hover:underline mt-1">
              <Globe size={10} /> {profile.website}
            </a>
          )}
        </div>

        {/* Price panel */}
        <div className="flex items-end md:items-start flex-col gap-3">
          {quoteLoading ? (
            <div className="flex items-center gap-2 text-slate-400 text-sm">
              <Loader2 size={16} className="animate-spin" /> Loading quote…
            </div>
          ) : quoteError ? (
            <div className="flex items-center gap-2 text-amber-600 text-xs bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <AlertCircle size={13} /> {quoteError}
            </div>
          ) : quote ? (
            <div>
              <div className="text-3xl font-bold font-mono text-slate-900">
                ${quote.price.toFixed(2)}
              </div>
              <div className={`inline-flex items-center gap-1 font-mono text-sm font-semibold mt-1 ${isPos ? 'text-emerald-700' : 'text-rose-700'}`}>
                {isPos ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                {isPos ? '+' : ''}{quote.change.toFixed(2)} ({isPos ? '+' : ''}{quote.pctChange.toFixed(2)}%)
              </div>
              <div className="mt-1">
                <DataSourceLabel label="Live quote" source="Finnhub" />
                {quote.timestamp && (
                  <span className="text-[10px] text-slate-400 block">
                    as of {new Date(quote.timestamp).toLocaleTimeString('en-US', { timeZone: 'America/New_York' })} ET
                  </span>
                )}
              </div>
            </div>
          ) : null}

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" icon={isSaved ? BookmarkCheck : Bookmark}
              onClick={() => toggleWatchlist(cleanSymbol)}
              className={isSaved ? 'text-amber-700 border-amber-300' : ''}>
              {isSaved ? 'Watching' : 'Watchlist'}
            </Button>
            <Button variant="success" size="sm" disabled={!currentPrice}
              onClick={() => setTradeModal({ open: true, type: 'BUY' })}>Buy</Button>
            <Button variant="danger" size="sm" disabled={!currentPrice}
              onClick={() => setTradeModal({ open: true, type: 'SELL' })}>Sell</Button>
            <Button size="sm" variant="primary"
              onClick={() => setAnalyzeDialog(true)}>
              Analyze Stock
            </Button>
            <button onClick={loadQuote} title="Refresh quote"
              className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-slate-700 hover:border-slate-300 transition-colors">
              <RefreshCw size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Download Status Panel (shown when job is active) ── */}
      {activeJobId && !downloadDone && (
        <DownloadStatusPanel
          jobId={activeJobId}
          symbol={cleanSymbol}
          onReady={handleDownloadReady}
        />
      )}
      {downloadDone && !activeJobId && null}

      {/* ── Main Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Left 2 cols: OHLC + Historical Chart + News */}
        <div className="lg:col-span-2 space-y-5">

          {/* OHLC Stats */}
          {quote && (
            <Card title="Today's Market Data" subtitle={<DataSourceLabel label="Source" source="Finnhub" />}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <QuoteStat label="Open" value={`$${quote.open.toFixed(2)}`} />
                <QuoteStat label="High" value={`$${quote.high.toFixed(2)}`} />
                <QuoteStat label="Low" value={`$${quote.low.toFixed(2)}`} />
                <QuoteStat label="Prev Close" value={`$${quote.prevClose.toFixed(2)}`} />
                <QuoteStat label="Change" value={`${isPos ? '+' : ''}$${quote.change.toFixed(2)}`} />
                <QuoteStat label="% Change" value={`${isPos ? '+' : ''}${quote.pctChange.toFixed(2)}%`} />
              </div>
            </Card>
          )}

          {/* Historical Chart */}
          <Card
            title="Historical Price Chart"
            subtitle={<DataSourceLabel label="Source" source="Yahoo Finance · Daily (1d) · Adjusted" />}
            action={
              <button onClick={() => setAnalyzeDialog(true)}
                className="text-xs text-indigo-600 font-medium hover:text-indigo-800">
                Analyze Stock →
              </button>
            }
          >
            <HistoricalChart
              symbol={cleanSymbol}
              interval="1d"
              onAnalyzeClick={() => setAnalyzeDialog(true)}
            />
          </Card>

          {/* Peers */}
          {peers.length > 0 && (
            <Card title="Similar Companies" subtitle="Peers from Finnhub">
              <div className="flex flex-wrap gap-2">
                {peers.map((peer) => (
                  <button
                    key={peer}
                    onClick={() => navigate(`/stocks/${peer}`)}
                    className="px-3 py-1 text-xs font-mono font-semibold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg border border-slate-200 transition-colors">
                    {peer}
                  </button>
                ))}
              </div>
              <DataSourceLabel source="Finnhub" />
            </Card>
          )}

          {/* Company News */}
          {news.length > 0 && (
            <Card
              title="Company News"
              subtitle={<DataSourceLabel label="Source" source="Finnhub" />}
              action={<Newspaper size={14} className="text-slate-400" />}
            >
              <div className="space-y-3">
                {news.slice(0, 5).map((item, i) => (
                  <a key={i} href={item.url} target="_blank" rel="noopener noreferrer"
                    className="block group">
                    <div className="flex gap-3">
                      {item.image && (
                        <img src={item.image} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0 bg-slate-100" onError={(e) => { e.target.style.display = 'none'; }} />
                      )}
                      <div>
                        <p className="text-sm font-medium text-slate-800 group-hover:text-indigo-700 line-clamp-2 transition-colors">
                          {item.headline}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {item.source} · {item.datetime ? new Date(item.datetime * 1000).toLocaleDateString() : ''}
                        </p>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right col: Position + AI shortcut */}
        <div className="space-y-4">
          {/* Simulated position */}
          <Card title="My Position" subtitle="Virtual paper trading">
            <div className="bg-slate-50 rounded-lg border border-slate-200 p-3 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Shares Held:</span>
                <span className="font-bold text-slate-900">{userHeldQuantity} Qty</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Avg Buy Price:</span>
                <span>{existingHolding ? `$${existingHolding.avgPrice?.toFixed(2) ?? '—'}` : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Current Value:</span>
                <span>{existingHolding && currentPrice ? `$${(userHeldQuantity * currentPrice).toFixed(2)}` : '—'}</span>
              </div>
              {existingHolding && (
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-slate-500">Unrealized P/L:</span>
                  <span className={existingHolding.pnl >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                    {existingHolding.pnl >= 0 ? '+' : ''}${existingHolding.pnl?.toFixed(2) ?? '0.00'}
                  </span>
                </div>
              )}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="success" size="sm" disabled={!currentPrice}
                onClick={() => setTradeModal({ open: true, type: 'BUY' })}>Buy</Button>
              <Button variant="danger" size="sm" disabled={userHeldQuantity <= 0}
                onClick={() => setTradeModal({ open: true, type: 'SELL' })}>Sell</Button>
            </div>
          </Card>

          {/* Company profile */}
          {profile && (
            <Card title="Company Info" subtitle={<DataSourceLabel source="Finnhub" />}>
              <div className="space-y-2 text-xs">
                {profile.country && <div className="flex justify-between"><span className="text-slate-500">Country</span><span className="font-medium">{profile.country}</span></div>}
                {profile.currency && <div className="flex justify-between"><span className="text-slate-500">Currency</span><span className="font-medium">{profile.currency}</span></div>}
                {profile.ipo && <div className="flex justify-between"><span className="text-slate-500">IPO Date</span><span className="font-medium">{profile.ipo}</span></div>}
                {profile.marketCap && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Market Cap</span>
                    <span className="font-medium">${(profile.marketCap).toLocaleString()} M</span>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* AI Analysis Panel */}
          <Card
            title="AI Model Analysis"
            subtitle="XGBoost · PyTorch LSTM · Hybrid"
            action={<BrainCircuit className="w-4 h-4 text-indigo-600" />}
          >
            {aiLoading ? (
              <div className="py-6 flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                <span>Checking AI model status for {cleanSymbol}...</span>
              </div>
            ) : aiData?.isTrained ? (
              <div className="space-y-3">
                {/* Direction Banner */}
                <div className={`p-2.5 rounded-lg border flex items-center justify-between ${
                  (aiData.hybridPrediction?.predicted_direction || aiData.xgbPrediction?.predicted_direction) === 'BULLISH'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : (aiData.hybridPrediction?.predicted_direction || aiData.xgbPrediction?.predicted_direction) === 'BEARISH'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-slate-100 border-slate-200 text-slate-800'
                }`}>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider block opacity-75">
                      Forecast ({aiData.hybridPrediction?.forecast_horizon || 'Next Day'})
                    </span>
                    <span className="text-sm font-bold">
                      {aiData.hybridPrediction?.predicted_direction || aiData.xgbPrediction?.predicted_direction}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold tracking-wider block opacity-75">
                      Predicted Return
                    </span>
                    <span className="text-sm font-mono font-bold">
                      {(aiData.hybridPrediction?.predicted_return_pct ?? aiData.xgbPrediction?.predicted_return_pct) > 0 ? '+' : ''}
                      {aiData.hybridPrediction?.predicted_return_pct ?? aiData.xgbPrediction?.predicted_return_pct}%
                    </span>
                  </div>
                </div>

                {/* Return-Based Target Close */}
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Target Close (USD):</span>
                    <span className="font-mono font-bold text-slate-900">
                      ${(aiData.hybridPrediction?.return_based_close_prediction ?? aiData.xgbPrediction?.return_based_close_prediction)?.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-slate-500">Reference Close:</span>
                    <span className="font-mono text-slate-700">
                      ${(aiData.hybridPrediction?.reference_close ?? aiData.xgbPrediction?.reference_close)?.toFixed(2)}
                    </span>
                  </div>
                  {aiData.hybridPrediction?.agreement_status && (
                    <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-200">
                      <span className="text-slate-500">Model Agreement:</span>
                      <span className="font-semibold text-indigo-700">
                        {aiData.hybridPrediction.agreement_status}
                      </span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="space-y-1.5 pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full flex items-center justify-center gap-1.5"
                    onClick={() => navigate(`/ai-analyzer?symbol=${cleanSymbol}`)}
                  >
                    <BrainCircuit className="w-3.5 h-3.5" /> Open Full AI Analyzer
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => navigate(`/ai-analyzer?symbol=${cleanSymbol}&autoTrain=true`)}
                  >
                    Retrain Models
                  </Button>
                </div>
              </div>
            ) : aiData?.isPreprocessed ? (
              <div className="space-y-3">
                <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-indigo-950">
                    <CheckCircle className="w-4 h-4 text-indigo-600" />
                    <span>ML Data Ready (30 Features)</span>
                  </div>
                  <p className="text-[11px] text-indigo-700 leading-relaxed">
                    10-year historical dataset downloaded and preprocessed. Train XGBoost & PyTorch LSTM to generate live forecasts.
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  className="w-full flex items-center justify-center gap-1.5"
                  onClick={() => navigate(`/ai-analyzer?symbol=${cleanSymbol}&autoTrain=true`)}
                >
                  <BrainCircuit className="w-3.5 h-3.5" /> Train AI Models in Analyzer
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Prepare 10-year historical data & 30 technical indicators to enable XGBoost & PyTorch LSTM predictions for {cleanSymbol}.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full flex items-center justify-center gap-1.5"
                  onClick={() => setAnalyzeDialog(true)}
                >
                  Analyze & Prepare Stock
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => navigate(`/ai-analyzer?symbol=${cleanSymbol}`)}
                >
                  Open AI Analyzer
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* ── Analyze Stock Dialog ── */}
      <AnalyzeStockDialog
        isOpen={analyzeDialog}
        onClose={() => setAnalyzeDialog(false)}
        onConfirm={handleConfirmAnalyze}
        stock={{ symbol: cleanSymbol, name: profile?.name || cleanSymbol }}
        loading={analyzeLoading}
      />

      {/* ── Paper Trading Modal ── */}
      <Modal
        isOpen={tradeModal.open}
        onClose={() => setTradeModal({ open: false, type: 'BUY' })}
        title={`Virtual ${tradeModal.type === 'BUY' ? 'Buy' : 'Sell'} Order`}
        subtitle={`${cleanSymbol} – ${profile?.name || cleanSymbol}`}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setTradeModal({ open: false, type: 'BUY' })}>Cancel</Button>
            <Button variant={tradeModal.type === 'BUY' ? 'success' : 'danger'} size="sm"
              onClick={handleExecuteTrade} disabled={!currentPrice}>
              Confirm {tradeModal.type}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded border border-slate-200 font-mono">
            <span className="text-slate-500">Execution Price:</span>
            <span className="text-sm font-bold text-slate-900">
              {currentPrice ? `$${currentPrice.toFixed(2)}` : 'Loading…'}
            </span>
          </div>
          <div>
            <label className="text-slate-600 font-medium block mb-1">Quantity (Shares):</label>
            <input type="number" min={1} max={tradeModal.type === 'SELL' ? userHeldQuantity : 10000}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full bg-slate-50 border border-slate-300 rounded px-3 py-1.5 font-mono text-sm focus:outline-none focus:border-slate-500" />
            {tradeModal.type === 'SELL' && (
              <span className="text-[11px] text-slate-400 mt-0.5 block">Available: {userHeldQuantity} shares</span>
            )}
          </div>
          <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1.5 font-mono text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Estimated Total:</span>
              <span className="font-bold text-slate-900">${estimatedOrderValue.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Virtual Balance:</span>
              <span className="text-emerald-700 font-medium">${balance.toFixed(2)}</span>
            </div>
          </div>
          <div className="p-2.5 bg-amber-50/80 border border-amber-200 rounded text-[11px] text-amber-800 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>Simulated paper trade. No real money is involved.</span>
          </div>
        </div>
      </Modal>
    </div>
  );
}
