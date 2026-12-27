import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import {
  BrainCircuit,
  Cpu,
  TrendingUp,
  TrendingDown,
  Info,
  AlertTriangle,
  Sparkles,
  BarChart3,
  Database,
  Play,
  Loader2,
  CheckCircle,
  ShieldCheck,
  Zap,
  Activity,
  Layers,
  Award,
  Calendar,
  Target,
  BarChart2,
  ListChecks,
  Clock,
  RefreshCw,
  GitMerge,
  Scale,
  Sliders,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import { DEMO_STOCKS } from '../data/demoStocks';
import { mlService } from '../services/mlService';
import { historicalService } from '../services/historicalService';
import { xgboostService } from '../services/xgboostService';
import { lstmService } from '../services/lstmService';
import { predictionService } from '../services/predictionService';

// ─── Small helper components ──────────────────────────────────────────────────
function MetricRow({ label, value, highlight, subtitle }) {
  return (
    <div className="flex justify-between items-center text-xs py-0.5">
      <div>
        <span className="text-slate-500">{label}:</span>
        {subtitle && <span className="block text-[10px] text-slate-400 font-normal">{subtitle}</span>}
      </div>
      <span className={`font-mono font-semibold text-right ${highlight || 'text-slate-900'}`}>{value ?? '—'}</span>
    </div>
  );
}

function SplitMetricsBlock({ title, metrics, isReturn }) {
  if (!metrics) return null;
  return (
    <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-0.5">
      <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1">{title}</p>
      <MetricRow label="Samples"  value={metrics.sample_count} />
      <MetricRow label="MAE"      value={metrics.mae} />
      <MetricRow label="MSE"      value={metrics.mse} />
      <MetricRow label="RMSE"     value={metrics.rmse} />
      <MetricRow label="R²"       value={metrics.r2_score}
        highlight={metrics.r2_score >= 0 ? 'text-emerald-700' : 'text-rose-700'} />
      {isReturn && metrics.directional_accuracy_pct != null && (
        <MetricRow label="Dir. Acc." value={`${metrics.directional_accuracy_pct}%`} highlight="text-blue-700" />
      )}
    </div>
  );
}

function ClassMetricsBlock({ title, cls }) {
  if (!cls) return null;
  const acc = cls.accuracy != null ? `${(cls.accuracy * 100).toFixed(1)}%` : (cls.classification_accuracy != null ? `${(cls.classification_accuracy * 100).toFixed(1)}%` : '—');
  return (
    <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-0.5">
      <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1">{title}</p>
      <MetricRow label="Samples"      value={cls.total_samples || cls.sample_count} />
      <MetricRow label="Three-Class Acc" value={acc} highlight="text-blue-700" />
      <MetricRow label="Macro F1"     value={cls.macro_f1} />
      <MetricRow label="W. Precision" value={cls.weighted_precision} />
      <MetricRow label="W. Recall"    value={cls.weighted_recall} />
      <MetricRow label="W. F1"        value={cls.weighted_f1} />
    </div>
  );
}

function ConfusionMatrix({ data }) {
  if (!data?.matrix || !data?.labels) return null;
  const { labels, matrix } = data;
  const colorFor = (r, c) => (r === c ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-white text-slate-600');
  return (
    <div className="overflow-x-auto">
      <table className="text-[11px] font-mono border-collapse w-full">
        <thead>
          <tr>
            <th className="text-left text-slate-400 font-normal p-1 border border-slate-200">Act\Pred</th>
            {labels.map((l) => (
              <th key={l} className="p-1 border border-slate-200 text-slate-700 font-semibold">{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, ri) => (
            <tr key={ri}>
              <td className="p-1 border border-slate-200 text-slate-700 font-semibold">{labels[ri]}</td>
              {row.map((val, ci) => (
                <td key={ci} className={`p-1 border border-slate-200 text-center ${colorFor(ri, ci)}`}>
                  {val}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[10px] text-slate-400 mt-1">{data.description}</p>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AIAnalyzer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSymbol = (searchParams.get('symbol') || DEMO_STOCKS[0].symbol).trim().toUpperCase();

  const [selectedSymbol, setSelectedSymbol] = useState(initialSymbol);
  const [customInput, setCustomInput] = useState('');
  const [availableStockList, setAvailableStockList] = useState([]);
  const [interval, setIntervalState] = useState('1d'); // '1d' or '1wk'

  // Preprocessing pipeline state
  const [prepStatus,   setPrepStatus]   = useState('idle');
  const [prepMetadata, setPrepMetadata] = useState(null);
  const [prepError,    setPrepError]    = useState(null);

  // Hardware device state (GPU / CPU)
  const [xgbDeviceInfo,  setXgbDeviceInfo]  = useState(null);
  const [lstmDeviceInfo, setLstmDeviceInfo] = useState(null);

  // XGBoost training & prediction state
  const [xgbStatus,         setXgbStatus]         = useState('idle');
  const [xgbStatusMessage,  setXgbStatusMessage]  = useState('');
  const [xgbError,          setXgbError]          = useState(null);
  const [xgbReport,         setXgbReport]         = useState(null);
  const [xgbFullMetrics,    setXgbFullMetrics]    = useState(null);
  const [xgbPrediction,     setXgbPrediction]     = useState(null);
  const [featureImportance, setFeatureImportance] = useState(null);

  // PyTorch LSTM state
  const [lstmStatus,        setLstmStatus]        = useState('idle');
  const [lstmStatusMessage, setLstmStatusMessage] = useState('');
  const [lstmError,         setLstmError]         = useState(null);
  const [lstmReport,        setLstmReport]        = useState(null);
  const [lstmPrediction,    setLstmPrediction]    = useState(null);
  const [lstmProgress,      setLstmProgress]      = useState(null);

  // Advanced LSTM Training Config
  const [showLstmConfig, setShowLstmConfig] = useState(false);
  const [lstmConfig, setLstmConfig] = useState({
    epochs: 35,
    sequence_length: 20,
    batch_size: 32,
    learning_rate: 0.001,
  });

  // Hybrid Ensemble & Comparison state
  const [hybridPrediction, setHybridPrediction] = useState(null);
  const [comparisonData,   setComparisonData]   = useState(null);
  const [ensembleReport,   setEnsembleReport]   = useState(null);
  const [isPredicting,     setIsPredicting]     = useState(false);

  // Prediction tracking state
  const [predHistory,     setPredHistory]     = useState(null);
  const [predPerformance, setPredPerformance] = useState(null);
  const [isEvaluating,    setIsEvaluating]    = useState(false);

  // Active tab for in-depth model metrics
  const [activeModelTab, setActiveModelTab] = useState('comparison');

  // Fetch hardware acceleration device info for both XGBoost & PyTorch on mount
  useEffect(() => {
    xgboostService
      .getDeviceStatus()
      .then((data) => {
        if (data?.device_info) setXgbDeviceInfo(data.device_info);
      })
      .catch((err) => console.warn('XGBoost device status notice:', err));

    lstmService
      .getDeviceStatus()
      .then((data) => {
        if (data?.device_info) setLstmDeviceInfo(data.device_info);
      })
      .catch((err) => console.warn('LSTM device status notice:', err));
  }, []);

  // Check status and fetch all data for selectedSymbol and interval
  const checkStatus = useCallback(async (symbol, intv = interval) => {
    setPrepError(null);
    setXgbError(null);
    setLstmError(null);

    // 1. Check Part 6 Preprocessing
    try {
      const data = await mlService.getPreprocessingStatus(symbol);
      if (data && data.job_status === 'completed' && data.metadata) {
        setPrepStatus('completed');
        setPrepMetadata(data.metadata);
      } else if (data && data.job_status === 'running') {
        setPrepStatus('running');
      } else {
        setPrepStatus('idle');
        setPrepMetadata(null);
      }
    } catch {
      setPrepStatus('idle');
      setPrepMetadata(null);
    }

    // 2. Check XGBoost Model Status
    try {
      const xgbData = await xgboostService.getTrainingStatus(symbol);
      if (xgbData && xgbData.job_status === 'completed') {
        setXgbStatus('completed');
        setXgbStatusMessage(xgbData.message || 'Models ready');

        Promise.allSettled([
          xgboostService.getReport(symbol),
          xgboostService.getFeatureImportance(symbol),
          xgboostService.getFullMetrics(symbol),
          xgboostService.predict(symbol),
        ]).then(([repRes, featRes, metricsRes, predRes]) => {
          if (repRes.status === 'fulfilled' && repRes.value?.report) setXgbReport(repRes.value.report);
          if (featRes.status === 'fulfilled' && featRes.value) setFeatureImportance(featRes.value);
          if (metricsRes.status === 'fulfilled' && metricsRes.value?.metrics) setXgbFullMetrics(metricsRes.value.metrics);
          if (predRes.status === 'fulfilled' && predRes.value?.status === 'success') setXgbPrediction(predRes.value);
        });
      } else if (xgbData && xgbData.job_status === 'running') {
        setXgbStatus('running');
        setXgbStatusMessage(xgbData.message || 'Training in progress...');
      } else {
        setXgbStatus('not_trained');
        setXgbStatusMessage('Model training required');
        setXgbReport(null);
        setXgbFullMetrics(null);
        setXgbPrediction(null);
        setFeatureImportance(null);
      }
    } catch {
      setXgbStatus('not_trained');
    }

    // 3. Check PyTorch LSTM Model Status
    try {
      const lstmData = await lstmService.getTrainingStatus(symbol, intv);
      if (lstmData && lstmData.job?.status === 'completed') {
        setLstmStatus('completed');
        setLstmStatusMessage(lstmData.job.message || 'LSTM ready');

        Promise.allSettled([
          lstmService.getReport(symbol, intv),
          lstmService.predict(symbol, intv),
        ]).then(([repRes, predRes]) => {
          if (repRes.status === 'fulfilled' && repRes.value?.evaluation_report) {
            setLstmReport(repRes.value.evaluation_report);
          }
          if (predRes.status === 'fulfilled' && predRes.value?.status === 'success') {
            setLstmPrediction(predRes.value);
          }
        });
      } else if (lstmData && lstmData.job?.status === 'training') {
        setLstmStatus('running');
        setLstmStatusMessage(lstmData.job.message || 'LSTM training in progress...');
        setLstmProgress(lstmData.job);
      } else {
        setLstmStatus('not_trained');
        setLstmStatusMessage(intv === '1wk' ? 'Weekly (1wk) LSTM NOT TRAINED' : 'PyTorch LSTM training required');
        setLstmReport(null);
        setLstmPrediction(null);
      }
    } catch {
      setLstmStatus('not_trained');
    }

    // 4. Comparison & Hybrid Ensemble
    try {
      Promise.allSettled([
        lstmService.getModelComparison(symbol, intv),
        lstmService.predictHybrid(symbol, intv),
        lstmService.getEnsembleReport(symbol, intv),
        predictionService.getPredictionHistory(symbol, { limit: 10 }).catch(() => null),
        predictionService.getPredictionPerformance(symbol).catch(() => null),
      ]).then(([compRes, hybRes, repRes, histRes, perfRes]) => {
        if (compRes.status === 'fulfilled' && compRes.value?.comparison_table) {
          setComparisonData(compRes.value);
        }
        if (hybRes.status === 'fulfilled' && hybRes.value?.status === 'success') {
          setHybridPrediction(hybRes.value);
        }
        if (repRes.status === 'fulfilled' && repRes.value?.test_metrics) {
          setEnsembleReport(repRes.value);
        }
        if (histRes.status === 'fulfilled' && histRes.value) {
          setPredHistory(histRes.value);
        }
        if (perfRes.status === 'fulfilled' && perfRes.value) {
          setPredPerformance(perfRes.value);
        }
      });
    } catch (e) {
      console.warn('Comparison fetch notice:', e);
    }
  }, [interval]);

  // ── Dynamically load available stocks (preprocessed + downloaded + demo) ──
  useEffect(() => {
    let active = true;
    const loadStocks = async () => {
      try {
        const [procRes, histRes] = await Promise.allSettled([
          mlService.getPreprocessedSymbols(),
          historicalService.listSymbols(),
        ]);

        const map = new Map();

        // 1. Add demo stocks
        DEMO_STOCKS.forEach((d) => {
          map.set(d.symbol, {
            symbol: d.symbol,
            name: d.name,
            price: d.price,
            isDemo: true,
            isPreprocessed: false,
          });
        });

        // 2. Add downloaded historical symbols
        if (histRes.status === 'fulfilled' && histRes.value?.datasets) {
          histRes.value.datasets.forEach((item) => {
            const sym = item.symbol.toUpperCase();
            const prev = map.get(sym) || { symbol: sym, name: sym };
            map.set(sym, {
              ...prev,
              hasHistorical: true,
            });
          });
        }

        // 3. Add preprocessed symbols
        if (procRes.status === 'fulfilled' && procRes.value?.symbols) {
          procRes.value.symbols.forEach((item) => {
            const sym = item.symbol.toUpperCase();
            const prev = map.get(sym) || { symbol: sym, name: sym };
            map.set(sym, {
              ...prev,
              isPreprocessed: true,
              totalRows: item.total_rows,
            });
          });
        }

        // 4. Ensure current selectedSymbol is present in list
        if (selectedSymbol && !map.has(selectedSymbol)) {
          map.set(selectedSymbol, {
            symbol: selectedSymbol,
            name: selectedSymbol,
            isCustom: true,
          });
        }

        if (active) {
          setAvailableStockList(Array.from(map.values()));
        }
      } catch (e) {
        console.warn('Could not load dynamic stock list:', e);
      }
    };

    loadStocks();
    return () => { active = false; };
  }, [selectedSymbol]);

  // ── Sync URL parameter symbol ──
  useEffect(() => {
    const s = searchParams.get('symbol');
    if (s) {
      setSelectedSymbol(s.trim().toUpperCase());
    }
  }, [searchParams]);

  // ── Auto-train when directed from Stock Details with autoTrain=true ──
  const autoTrainTriggeredRef = useRef(false);
  useEffect(() => {
    const isAutoTrain = searchParams.get('autoTrain') === 'true';
    if (isAutoTrain && !autoTrainTriggeredRef.current && prepStatus === 'completed') {
      autoTrainTriggeredRef.current = true;
      const nextP = new URLSearchParams(searchParams);
      nextP.delete('autoTrain');
      setSearchParams(nextP, { replace: true });

      if (xgbStatus !== 'completed' && xgbStatus !== 'running') {
        handleTrainXGBoost();
      }
    }
  }, [prepStatus, xgbStatus, searchParams, setSearchParams]);

  useEffect(() => {
    checkStatus(selectedSymbol, interval);
  }, [selectedSymbol, interval, checkStatus]);

  // Execute Part 6 Preprocessing
  const handleRunPreprocessing = async () => {
    setPrepStatus('running');
    setPrepError(null);
    try {
      const runRes = await mlService.runPreprocessing(selectedSymbol);
      if (runRes.job_status === 'completed' && runRes.metadata) {
        setPrepStatus('completed');
        setPrepMetadata(runRes.metadata);
        return;
      }

      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await mlService.getPreprocessingStatus(selectedSymbol);
          if (statusRes.job_status === 'completed') {
            clearInterval(pollInterval);
            setPrepStatus('completed');
            setPrepMetadata(statusRes.metadata);
          } else if (statusRes.job_status === 'failed') {
            clearInterval(pollInterval);
            setPrepStatus('failed');
            setPrepError(statusRes.error || 'Preprocessing failed');
          }
        } catch {
          clearInterval(pollInterval);
          setPrepStatus('failed');
          setPrepError('Failed to poll preprocessing status.');
        }
      }, 1500);
    } catch (err) {
      setPrepStatus('failed');
      setPrepError(err.message || 'Failed to start preprocessing pipeline.');
    }
  };

  // Execute XGBoost Training
  const handleTrainXGBoost = async () => {
    setXgbStatus('running');
    setXgbError(null);
    setXgbStatusMessage('Initiating GPU/CPU XGBoost training pipeline...');
    try {
      await xgboostService.trainModel(selectedSymbol);

      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await xgboostService.getTrainingStatus(selectedSymbol);
          if (statusRes.job_status === 'completed') {
            clearInterval(pollInterval);
            setXgbStatus('completed');
            setXgbStatusMessage(statusRes.message || 'Training completed');
            checkStatus(selectedSymbol, interval);
          } else if (statusRes.job_status === 'failed') {
            clearInterval(pollInterval);
            setXgbStatus('failed');
            setXgbError(statusRes.error || 'XGBoost training failed');
          } else {
            setXgbStatusMessage(statusRes.message || 'Training in progress...');
          }
        } catch {
          clearInterval(pollInterval);
          setXgbStatus('failed');
          setXgbError('Failed to poll XGBoost training status.');
        }
      }, 1500);
    } catch (err) {
      setXgbStatus('failed');
      setXgbError(err.message || 'Failed to initiate XGBoost training.');
    }
  };

  // Execute PyTorch LSTM Training
  const handleTrainLSTM = async () => {
    setLstmStatus('running');
    setLstmError(null);
    setLstmStatusMessage(`Starting PyTorch LSTM training (${lstmConfig.epochs} epochs)...`);
    try {
      await lstmService.trainModel(selectedSymbol, interval, lstmConfig);

      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await lstmService.getTrainingStatus(selectedSymbol, interval);
          const job = statusRes.job;
          if (job?.status === 'completed') {
            clearInterval(pollInterval);
            setLstmStatus('completed');
            setLstmStatusMessage(job.message || 'PyTorch LSTM trained successfully');
            setLstmProgress(null);
            checkStatus(selectedSymbol, interval);
          } else if (job?.status === 'failed') {
            clearInterval(pollInterval);
            setLstmStatus('failed');
            setLstmError(job.error || 'PyTorch LSTM training failed');
            setLstmProgress(null);
          } else if (job?.status === 'training') {
            setLstmProgress(job);
            setLstmStatusMessage(job.message || `Training epoch ${job.current_epoch}/${job.total_epochs}...`);
          }
        } catch {
          clearInterval(pollInterval);
          setLstmStatus('failed');
          setLstmError('Failed to poll LSTM training status.');
        }
      }, 1500);
    } catch (err) {
      setLstmStatus('failed');
      setLstmError(err.message || 'Failed to start PyTorch LSTM training.');
    }
  };

  // Run predictions for all models & record to database
  const handleRunAllPredictions = async () => {
    setIsPredicting(true);
    try {
      const [xgbP, lstmP, hybP] = await Promise.allSettled([
        xgboostService.predict(selectedSymbol),
        lstmService.predict(selectedSymbol, interval),
        lstmService.predictHybrid(selectedSymbol, interval),
      ]);

      if (xgbP.status === 'fulfilled' && xgbP.value?.status === 'success') {
        setXgbPrediction(xgbP.value);
        predictionService.recordPrediction(selectedSymbol, xgbP.value, { modelType: 'XGBoost', interval }).catch(() => {});
      }
      if (lstmP.status === 'fulfilled' && lstmP.value?.status === 'success') {
        setLstmPrediction(lstmP.value);
        predictionService.recordPrediction(selectedSymbol, lstmP.value, { modelType: 'LSTM', interval }).catch(() => {});
      }
      if (hybP.status === 'fulfilled' && hybP.value?.status === 'success') {
        setHybridPrediction(hybP.value);
        predictionService.recordPrediction(selectedSymbol, hybP.value, { modelType: 'Hybrid', interval }).catch(() => {});
      }

      // Refresh comparison after predictions
      const comp = await lstmService.getModelComparison(selectedSymbol, interval).catch(() => null);
      if (comp?.comparison_table) setComparisonData(comp);
    } catch (err) {
      alert(err.message || 'Error generating predictions.');
    } finally {
      setIsPredicting(false);
    }
  };

  // Evaluate pending predictions
  const handleEvaluatePending = async () => {
    setIsEvaluating(true);
    try {
      await predictionService.evaluatePending();
      const perf = await predictionService.getPredictionPerformance(selectedSymbol).catch(() => null);
      if (perf) setPredPerformance(perf);
      const hist = await predictionService.getPredictionHistory(selectedSymbol, { limit: 10 }).catch(() => null);
      if (hist) setPredHistory(hist);
    } catch (err) {
      console.warn('Evaluate pending error:', err);
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              AI Quantitative Stock Analyzer
            </h1>
            <Badge variant="positive" size="xs">Part 8 Multi-Model Active</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            XGBoost · PyTorch Dual-Head LSTM · Validation-Weighted Hybrid Ensemble · Agreement Diagnostics
          </p>
        </div>

        {/* Hardware badges */}
        <div className="flex flex-wrap items-center gap-2">
          {/* XGBoost device */}
          {xgbDeviceInfo?.gpu_available ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-medium">
              <Zap className="w-3.5 h-3.5 text-emerald-600" />
              <span>XGBoost: {xgbDeviceInfo.gpu_name} (CUDA {xgbDeviceInfo.cuda_version || '12.4'})</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700 text-xs font-mono font-medium">
              <Cpu className="w-3.5 h-3.5 text-slate-500" />
              <span>XGBoost: CPU Mode</span>
            </div>
          )}

          {/* PyTorch device */}
          {lstmDeviceInfo?.cuda_available ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-medium">
              <Zap className="w-3.5 h-3.5 text-emerald-600" />
              <span>PyTorch: {lstmDeviceInfo.gpu_name || 'CUDA'}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700 text-xs font-mono font-medium">
              <Cpu className="w-3.5 h-3.5 text-slate-500" />
              <span>PyTorch: CPU Mode (v{lstmDeviceInfo?.torch_version || '2.15'})</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Selection & Pipeline Control Bar ────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        {/* Row 1: Stock Asset Selection & Modeling Frequency */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          {/* Left: Stock Asset Selector & Find Input */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700">Stock Asset:</label>
                {prepStatus === 'completed' ? (
                  <span className="text-[10px] font-mono font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    ML-Ready (30 Features)
                  </span>
                ) : (
                  <span className="text-[10px] font-mono font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    Preprocessing Pending
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedSymbol}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedSymbol(val);
                    setSearchParams({ symbol: val });
                  }}
                  className="min-w-[200px] sm:min-w-[260px] bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-slate-500"
                >
                  {/* Preprocessed Stocks */}
                  {availableStockList.some((s) => s.isPreprocessed) && (
                    <optgroup label="✓ ML Preprocessed & Ready">
                      {availableStockList.filter((s) => s.isPreprocessed).map((s) => (
                        <option key={s.symbol} value={s.symbol}>
                          {s.symbol} {s.name && s.name !== s.symbol ? `— ${s.name}` : ''} ({s.totalRows ? `${s.totalRows} rows` : 'ML-Ready'})
                        </option>
                      ))}
                    </optgroup>
                  )}

                  {/* Other / Demo Stocks */}
                  <optgroup label="Demo & Market Stocks">
                    {availableStockList.filter((s) => !s.isPreprocessed).map((s) => (
                      <option key={s.symbol} value={s.symbol}>
                        {s.symbol} {s.name && s.name !== s.symbol ? `— ${s.name}` : ''} {s.price ? `($${s.price.toFixed(2)})` : ''}
                      </option>
                    ))}
                  </optgroup>
                </select>

                {/* Quick Symbol Entry Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customInput.trim()) return;
                    const clean = customInput.trim().toUpperCase();
                    setSelectedSymbol(clean);
                    setSearchParams({ symbol: clean });
                    setCustomInput('');
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="Find ticker..."
                    className="w-24 sm:w-28 uppercase bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono font-bold text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:font-normal focus:outline-none focus:border-slate-500"
                  />
                  <Button type="submit" variant="secondary" size="sm" className="px-2.5 py-2 shrink-0" title="Load Stock">
                    <Search className="w-3.5 h-3.5" />
                  </Button>
                </form>
              </div>
            </div>
          </div>

          {/* Right: Modeling Frequency Toggle */}
          <div className="shrink-0">
            <label className="text-xs font-semibold text-slate-700 block mb-1">Modeling Frequency:</label>
            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setIntervalState('1d')}
                className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-md whitespace-nowrap transition-colors ${
                  interval === '1d' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Daily (1d)
              </button>
              <button
                type="button"
                onClick={() => setIntervalState('1wk')}
                className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-md whitespace-nowrap transition-colors ${
                  interval === '1wk' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Weekly (1wk)
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Pipeline Action Buttons (Full Width, Never Squished) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={Play}
              disabled={prepStatus === 'running'}
              onClick={handleRunPreprocessing}
            >
              {prepStatus === 'running' ? 'Preprocessing...' : '1. Run Preprocessing'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={Sparkles}
              disabled={xgbStatus === 'running' || prepStatus !== 'completed'}
              onClick={handleTrainXGBoost}
            >
              {xgbStatus === 'running' ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" /> Training XGBoost...
                </span>
              ) : '2. Train XGBoost'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={BrainCircuit}
              disabled={lstmStatus === 'running' || prepStatus !== 'completed'}
              onClick={handleTrainLSTM}
            >
              {lstmStatus === 'running' ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" /> Training LSTM...
                </span>
              ) : '3. Train PyTorch LSTM'}
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={Target}
              disabled={isPredicting || (xgbStatus !== 'completed' && lstmStatus !== 'completed')}
              onClick={handleRunAllPredictions}
            >
              {isPredicting ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" /> Predicting...
                </span>
              ) : 'Run Predictions (All)'}
            </Button>
          </div>
        </div>

        {/* Collapsible LSTM Hyperparameter config */}
        <div className="border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={() => setShowLstmConfig(!showLstmConfig)}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
          >
            <Sliders className="w-3 h-3" />
            <span>LSTM Hyperparameters & Epoch Configuration</span>
            {showLstmConfig ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          {showLstmConfig && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded border border-slate-200 mt-2 text-xs">
              <div>
                <label className="text-slate-500 text-[11px] block mb-0.5">Sequence Length (L)</label>
                <input
                  type="number"
                  value={lstmConfig.sequence_length}
                  onChange={(e) => setLstmConfig({ ...lstmConfig, sequence_length: parseInt(e.target.value, 10) || 20 })}
                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-xs"
                />
                <span className="text-[10px] text-slate-400">Past candles lookback</span>
              </div>
              <div>
                <label className="text-slate-500 text-[11px] block mb-0.5">Max Epochs</label>
                <input
                  type="number"
                  value={lstmConfig.epochs}
                  onChange={(e) => setLstmConfig({ ...lstmConfig, epochs: parseInt(e.target.value, 10) || 35 })}
                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-xs"
                />
                <span className="text-[10px] text-slate-400">With early stopping (pat=10)</span>
              </div>
              <div>
                <label className="text-slate-500 text-[11px] block mb-0.5">Batch Size</label>
                <select
                  value={lstmConfig.batch_size}
                  onChange={(e) => setLstmConfig({ ...lstmConfig, batch_size: parseInt(e.target.value, 10) })}
                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-xs"
                >
                  <option value={16}>16</option>
                  <option value={32}>32</option>
                  <option value={64}>64</option>
                </select>
                <span className="text-[10px] text-slate-400">Mini-batch size</span>
              </div>
              <div>
                <label className="text-slate-500 text-[11px] block mb-0.5">Learning Rate</label>
                <input
                  type="number"
                  step="0.0005"
                  value={lstmConfig.learning_rate}
                  onChange={(e) => setLstmConfig({ ...lstmConfig, learning_rate: parseFloat(e.target.value) || 0.001 })}
                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-xs"
                />
                <span className="text-[10px] text-slate-400">Adam optimizer LR</span>
              </div>
            </div>
          )}
        </div>

        {/* Live LSTM Training Progress Bar */}
        {lstmStatus === 'running' && (
          <div className="bg-blue-50 border border-blue-200 rounded p-3 text-xs space-y-2">
            <div className="flex items-center justify-between text-blue-900 font-semibold">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                {lstmStatusMessage}
              </span>
              {lstmProgress?.total_epochs && (
                <span className="font-mono">
                  {Math.round(((lstmProgress.current_epoch || 0) / lstmProgress.total_epochs) * 100)}%
                </span>
              )}
            </div>
            {lstmProgress?.total_epochs && (
              <div className="w-full bg-blue-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
                  style={{
                    width: `${((lstmProgress.current_epoch || 0) / lstmProgress.total_epochs) * 100}%`,
                  }}
                />
              </div>
            )}
            {lstmProgress?.train_loss != null && (
              <div className="flex gap-4 font-mono text-[11px] text-blue-800">
                <span>Train Loss: {lstmProgress.train_loss?.toFixed(4)}</span>
                <span>Val Loss: {lstmProgress.val_loss?.toFixed(4)}</span>
                <span>LR: {lstmProgress.lr?.toFixed(6)}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── THREE MODEL PREDICTION CARDS (Side-by-Side) ─────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* 1. XGBoost Forecast Card */}
        <Card
          title="1. XGBoost Model"
          subtitle={`Gradient boosted regression (${xgbPrediction?.device_used?.toUpperCase() || 'HOST'})`}
          action={
            xgbStatus === 'completed'
              ? <Badge variant="positive" size="xs">Trained</Badge>
              : <Badge variant="neutral" size="xs">{xgbStatus === 'running' ? 'Training...' : 'Not Trained'}</Badge>
          }
        >
          {xgbPrediction ? (
            <div className="text-center py-2 space-y-2.5">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-mono tracking-wide ${
                  xgbPrediction.predicted_direction === 'BULLISH'
                    ? 'bg-emerald-100 text-emerald-800'
                    : xgbPrediction.predicted_direction === 'BEARISH'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                {xgbPrediction.predicted_direction === 'BULLISH' && <TrendingUp className="w-4 h-4" />}
                {xgbPrediction.predicted_direction === 'BEARISH' && <TrendingDown className="w-4 h-4" />}
                {xgbPrediction.predicted_direction === 'NEUTRAL' && <Activity className="w-4 h-4" />}
                {xgbPrediction.predicted_direction}
              </div>

              <div className="pt-1 border-t border-slate-100 text-left space-y-1 text-xs">
                <MetricRow
                  label="Predicted Return"
                  value={`${xgbPrediction.predicted_return_pct >= 0 ? '+' : ''}${xgbPrediction.predicted_return_pct}%`}
                  highlight={xgbPrediction.predicted_return_pct >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}
                />
                <MetricRow
                  label="Return-Based Close"
                  subtitle="Latest Close * (1 + Return%)"
                  value={`$${(xgbPrediction.return_based_close_prediction || xgbPrediction.predicted_close)?.toFixed(2)}`}
                  highlight="text-slate-900 font-bold"
                />
                <MetricRow
                  label="Direct Head Output"
                  subtitle="Raw regression head"
                  value={`$${xgbPrediction.direct_close_prediction != null ? xgbPrediction.direct_close_prediction.toFixed(2) : '—'}`}
                  highlight="text-slate-500 font-mono"
                />
                <MetricRow label="Reference Close" value={`$${xgbPrediction.latest_actual_close?.toFixed(2) || '—'}`} />
                <MetricRow label="Reference Date" value={xgbPrediction.last_historical_candle_date} />
                <MetricRow label="Target Date" value={xgbPrediction.target_candle_date} />
                <MetricRow label="Horizon" value={xgbPrediction.forecast_horizon} />
                <MetricRow label="Device" value={xgbPrediction.device_used?.toUpperCase()} />
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-xs text-slate-400">
              <p>Model not ready for {selectedSymbol}.</p>
              <p className="text-[10px] text-slate-500 mt-1">Train XGBoost to generate forecasts.</p>
            </div>
          )}
        </Card>

        {/* 2. PyTorch LSTM Forecast Card */}
        <Card
          title="2. PyTorch Dual LSTM"
          subtitle={`Sequence window (L=${lstmConfig.sequence_length}, CPU Mode)`}
          action={
            lstmStatus === 'completed'
              ? <Badge variant="positive" size="xs">Trained</Badge>
              : <Badge variant="neutral" size="xs">{lstmStatus === 'running' ? 'Training...' : (interval === '1wk' ? 'NOT TRAINED (1wk)' : 'Not Trained')}</Badge>
          }
        >
          {interval === '1wk' && lstmStatus !== 'completed' ? (
            <div className="text-center py-6 text-xs text-amber-700 bg-amber-50 rounded border border-amber-200 p-3">
              <AlertTriangle className="w-4 h-4 mx-auto mb-1 text-amber-600" />
              <p className="font-semibold">Weekly (1wk) LSTM NOT TRAINED</p>
              <p className="text-[11px] text-amber-800 mt-1">
                Only daily (1d) model artifacts exist for {selectedSymbol}. Please train the 1wk model to view weekly forecasts.
              </p>
            </div>
          ) : lstmPrediction ? (
            <div className="text-center py-2 space-y-2.5">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-mono tracking-wide ${
                  lstmPrediction.predicted_direction === 'BULLISH'
                    ? 'bg-emerald-100 text-emerald-800'
                    : lstmPrediction.predicted_direction === 'BEARISH'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                {lstmPrediction.predicted_direction === 'BULLISH' && <TrendingUp className="w-4 h-4" />}
                {lstmPrediction.predicted_direction === 'BEARISH' && <TrendingDown className="w-4 h-4" />}
                {lstmPrediction.predicted_direction === 'NEUTRAL' && <Activity className="w-4 h-4" />}
                {lstmPrediction.predicted_direction}
              </div>

              <div className="pt-1 border-t border-slate-100 text-left space-y-1 text-xs">
                <MetricRow
                  label="Predicted Return"
                  value={`${lstmPrediction.predicted_return_pct >= 0 ? '+' : ''}${lstmPrediction.predicted_return_pct}%`}
                  highlight={lstmPrediction.predicted_return_pct >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}
                />
                <MetricRow
                  label="Return-Based Close"
                  subtitle="Latest Close * (1 + Return%)"
                  value={`$${(lstmPrediction.return_based_close_prediction || lstmPrediction.predicted_close)?.toFixed(2)}`}
                  highlight="text-slate-900 font-bold"
                />
                <MetricRow
                  label="Direct Head Output"
                  subtitle="Raw regression head"
                  value={`$${lstmPrediction.direct_close_prediction != null ? lstmPrediction.direct_close_prediction.toFixed(2) : '—'}`}
                  highlight="text-slate-500 font-mono"
                />
                <MetricRow label="Reference Close" value={`$${lstmPrediction.latest_actual_close?.toFixed(2) || '—'}`} />
                <MetricRow label="Reference Date" value={lstmPrediction.last_historical_candle_date} />
                <MetricRow label="Target Date" value={lstmPrediction.target_candle_date} />
                <MetricRow label="Lookback (L)" value={`${lstmPrediction.sequence_length || 20} candles`} />
                <MetricRow label="Device" value={lstmPrediction.device_used?.toUpperCase() || 'CPU'} />
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-xs text-slate-400">
              <p>PyTorch LSTM not trained for {selectedSymbol} ({interval}).</p>
              <p className="text-[10px] text-slate-500 mt-1">Click "3. Train PyTorch LSTM" to train.</p>
            </div>
          )}
        </Card>

        {/* 3. Hybrid Ensemble Card */}
        <Card
          title="3. Hybrid Ensemble"
          subtitle="Validation-optimal weighted combination"
          action={
            hybridPrediction ? (
              <Badge
                variant={
                  hybridPrediction.agreement_status?.includes('HIGH')
                    ? 'positive'
                    : hybridPrediction.agreement_status?.includes('PARTIAL')
                    ? 'neutral'
                    : 'negative'
                }
                size="xs"
              >
                {hybridPrediction.agreement_status || 'Active'}
              </Badge>
            ) : (
              <Badge variant="neutral" size="xs">Pending</Badge>
            )
          }
        >
          {hybridPrediction ? (
            <div className="text-center py-2 space-y-2.5">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-mono tracking-wide ${
                  hybridPrediction.predicted_direction === 'BULLISH'
                    ? 'bg-emerald-100 text-emerald-800'
                    : hybridPrediction.predicted_direction === 'BEARISH'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                {hybridPrediction.predicted_direction === 'BULLISH' && <TrendingUp className="w-4 h-4" />}
                {hybridPrediction.predicted_direction === 'BEARISH' && <TrendingDown className="w-4 h-4" />}
                {hybridPrediction.predicted_direction === 'NEUTRAL' && <Activity className="w-4 h-4" />}
                Final: {hybridPrediction.predicted_direction}
              </div>

              <div className="pt-1 border-t border-slate-100 text-left space-y-1 text-xs">
                <MetricRow
                  label="Hybrid Return"
                  value={`${hybridPrediction.predicted_return_pct >= 0 ? '+' : ''}${hybridPrediction.predicted_return_pct}%`}
                  highlight={hybridPrediction.predicted_return_pct >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}
                />
                <MetricRow
                  label="Return-Based Close"
                  subtitle="Reference Close * (1 + Hybrid Return%)"
                  value={`$${(hybridPrediction.return_based_close_prediction || hybridPrediction.predicted_close)?.toFixed(2)}`}
                  highlight="text-slate-900 font-bold"
                />
                <MetricRow
                  label="Direct Head Output"
                  subtitle="Blended regression output"
                  value={`$${hybridPrediction.direct_close_prediction != null ? hybridPrediction.direct_close_prediction.toFixed(2) : '—'}`}
                  highlight="text-slate-500 font-mono"
                />
                <MetricRow
                  label="XGB Weight (w₁)"
                  subtitle="Optimized on validation return MSE"
                  value={hybridPrediction.weights?.xgboost != null ? `${(hybridPrediction.weights.xgboost * 100).toFixed(0)}%` : '—'}
                  highlight="text-indigo-700 font-bold"
                />
                <MetricRow
                  label="LSTM Weight (w₂)"
                  value={hybridPrediction.weights?.lstm != null ? `${(hybridPrediction.weights.lstm * 100).toFixed(0)}%` : '—'}
                  highlight="text-purple-700 font-bold"
                />
                <MetricRow label="Reference Close" value={`$${hybridPrediction.latest_actual_close?.toFixed(2) || '—'}`} />
                <MetricRow label="Reference Date" value={hybridPrediction.last_historical_candle_date} />
                <MetricRow label="Target Date" value={hybridPrediction.target_candle_date} />
                <MetricRow
                  label="Divergence"
                  value={hybridPrediction.divergence_pct != null ? `${hybridPrediction.divergence_pct}%` : '—'}
                  highlight={hybridPrediction.divergence_pct > 2.0 ? 'text-amber-700' : 'text-slate-700'}
                />
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-xs text-slate-400">
              <p>Hybrid requires predictions from both models.</p>
              <p className="text-[10px] text-slate-500 mt-1">Train both models to view blended estimates.</p>
            </div>
          )}
        </Card>
      </div>

      {/* ── Model Agreement Diagnostic Banner ────────────────────────────── */}
      {hybridPrediction && (
        <div
          className={`p-3.5 rounded border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            hybridPrediction.agreement_status?.includes('HIGH')
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : hybridPrediction.agreement_status?.includes('PARTIAL')
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-2">
            <Scale className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold uppercase tracking-wider block">
                Model Diagnostic: {hybridPrediction.agreement_status}
              </span>
              <p className="text-[11px] opacity-90 mt-0.5">
                {hybridPrediction.agreement_explanation || 'Agreement diagnostic calculated across individual model returns.'}
              </p>
            </div>
          </div>
          <div className="text-[11px] font-mono text-right shrink-0">
            <span>Divergence: {hybridPrediction.divergence_pct}%</span>
          </div>
        </div>
      )}

      {/* ── RIGOROUS MODEL COMPARISON & DETAILED TABS ────────────────────── */}
      <Card
        title="Model Performance, Evaluation & Comparison"
        subtitle={`Evaluation across Train, Validation, and untouched Test splits (${selectedSymbol} - ${interval})`}
        action={
          <div className="flex rounded border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              onClick={() => setActiveModelTab('comparison')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                activeModelTab === 'comparison' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Side-by-Side Comparison
            </button>
            <button
              onClick={() => setActiveModelTab('xgboost')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                activeModelTab === 'xgboost' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              XGBoost Deep Dive
            </button>
            <button
              onClick={() => setActiveModelTab('lstm')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                activeModelTab === 'lstm' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              PyTorch LSTM Deep Dive
            </button>
            <button
              onClick={() => setActiveModelTab('ensemble')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                activeModelTab === 'ensemble' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Hybrid Test Evaluation
            </button>
            <button
              onClick={() => setActiveModelTab('features')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                activeModelTab === 'features' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Feature Importance
            </button>
          </div>
        }
      >
        {/* TAB 1: SIDE-BY-SIDE COMPARISON TABLE */}
        {activeModelTab === 'comparison' && (
          <div className="space-y-4">
            {comparisonData?.scorecard && (
              <div className="bg-slate-50 border border-slate-200 rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-slate-800 block">{comparisonData.summary}</span>
                  <span className="text-slate-500 text-[11px]">
                    Evaluated on identical {comparisonData.scorecard.total_metrics} test metrics against a Naive Persistence Baseline.
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono font-bold shrink-0">
                  <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                    XGBoost: {comparisonData.scorecard.xgboost_wins} Wins
                  </span>
                  <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                    LSTM: {comparisonData.scorecard.lstm_wins} Wins
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    Hybrid: {comparisonData.scorecard.hybrid_wins || 0} Wins
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                    Ties: {comparisonData.scorecard.ties}
                  </span>
                </div>
              </div>
            )}

            {comparisonData?.comparison_table ? (
              <div className="overflow-x-auto border border-slate-200 rounded">
                <table className="w-full text-xs font-mono border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold text-left">
                      <th className="p-2.5">Evaluation Metric</th>
                      <th className="p-2.5">XGBoost</th>
                      <th className="p-2.5">PyTorch LSTM</th>
                      <th className="p-2.5">Hybrid Ensemble</th>
                      <th className="p-2.5">Naive Persistence Baseline</th>
                      <th className="p-2.5">Winner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {comparisonData.comparison_table.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2.5 font-sans font-semibold text-slate-800">
                          {row.metric}
                          <span className="block text-[10px] text-slate-400 font-mono">
                            {row.criteria === 'lower_better' ? '↓ lower is better' : '↑ higher is better'}
                          </span>
                        </td>
                        <td className="p-2.5 font-bold text-slate-900">
                          {row.xgboost != null ? row.xgboost : '—'}
                        </td>
                        <td className="p-2.5 font-bold text-slate-900">
                          {row.lstm != null ? row.lstm : '—'}
                        </td>
                        <td className="p-2.5 font-bold text-indigo-900 bg-indigo-50/30">
                          {row.hybrid != null ? row.hybrid : '—'}
                        </td>
                        <td className="p-2.5 text-slate-500">
                          {row.naive_baseline != null ? row.naive_baseline : '—'}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              row.winner === 'XGBoost'
                                ? 'bg-indigo-100 text-indigo-800'
                                : row.winner === 'LSTM'
                                ? 'bg-purple-100 text-purple-800'
                                : row.winner === 'Hybrid Ensemble'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {row.winner}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-slate-500">
                <p>Train both XGBoost and PyTorch LSTM to unlock the comparative scorecard.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: XGBOOST DEEP DIVE */}
        {activeModelTab === 'xgboost' && (
          <div className="space-y-4">
            {xgbFullMetrics ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Close Regression */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-slate-500" />
                      Model 1: Next Period Close Regression Head
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <SplitMetricsBlock title="Train" metrics={xgbFullMetrics.close_model?.train} />
                      <SplitMetricsBlock title="Validation" metrics={xgbFullMetrics.close_model?.validation} />
                      <SplitMetricsBlock title="Out-of-Sample Test" metrics={xgbFullMetrics.close_model?.test} />
                    </div>
                  </div>

                  {/* Return Regression */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-slate-500" />
                      Model 2: Next Period Return Regression Head
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <SplitMetricsBlock title="Train" metrics={xgbFullMetrics.return_model?.train} isReturn />
                      <SplitMetricsBlock title="Validation" metrics={xgbFullMetrics.return_model?.validation} isReturn />
                      <SplitMetricsBlock title="Out-of-Sample Test" metrics={xgbFullMetrics.return_model?.test} isReturn />
                    </div>
                  </div>
                </div>

                {/* Direction Classification & Confusion Matrix */}
                {xgbFullMetrics.direction_classification && (
                  <div className="border-t border-slate-200 pt-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                      Direction Classification & 3x3 Confusion Matrix (Derived from Predicted Return)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <ClassMetricsBlock title="Test Classification" cls={xgbFullMetrics.direction_classification.test} />
                      </div>
                      <div className="md:col-span-2 bg-slate-50 border border-slate-200 rounded p-3">
                        <p className="text-[11px] font-bold text-slate-600 uppercase mb-2">Test Confusion Matrix</p>
                        <ConfusionMatrix data={xgbFullMetrics.direction_classification.test?.confusion_matrix} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-slate-400">
                XGBoost full evaluation metrics not available. Train XGBoost to view.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PYTORCH LSTM DEEP DIVE */}
        {activeModelTab === 'lstm' && (
          <div className="space-y-4">
            {lstmReport ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-slate-500" />
                      Close Head Evaluation
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <SplitMetricsBlock title="Train" metrics={lstmReport.train?.close} />
                      <SplitMetricsBlock title="Validation" metrics={lstmReport.validation?.close} />
                      <SplitMetricsBlock title="Out-of-Sample Test" metrics={lstmReport.test?.close} />
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-slate-500" />
                      Return Head Evaluation
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <SplitMetricsBlock title="Train" metrics={lstmReport.train?.return} isReturn />
                      <SplitMetricsBlock title="Validation" metrics={lstmReport.validation?.return} isReturn />
                      <SplitMetricsBlock title="Out-of-Sample Test" metrics={lstmReport.test?.return} isReturn />
                    </div>
                  </div>
                </div>

                {/* Direction Classification & Confusion Matrix */}
                {lstmReport.test?.direction_classification && (
                  <div className="border-t border-slate-200 pt-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                      PyTorch LSTM Test Direction Classification & Confusion Matrix
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <ClassMetricsBlock title="Test Classification" cls={lstmReport.test.direction_classification} />
                      </div>
                      <div className="md:col-span-2 bg-slate-50 border border-slate-200 rounded p-3">
                        <p className="text-[11px] font-bold text-slate-600 uppercase mb-2">Test Confusion Matrix</p>
                        <ConfusionMatrix data={lstmReport.test.direction_classification?.confusion_matrix} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-slate-400">
                PyTorch LSTM evaluation report not available. Train LSTM to view.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: HYBRID ENSEMBLE TEST EVALUATION */}
        {activeModelTab === 'ensemble' && (
          <div className="space-y-4">
            {ensembleReport ? (
              <div className="space-y-4 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded p-3">
                  <h4 className="font-bold text-slate-800 mb-1">Validation Weight Optimization</h4>
                  <p className="text-slate-600 text-[11px]">
                    {ensembleReport.weights?.optimization_note ||
                      'Weights optimized analytically on the validation split by minimizing Return MSE. Test split is strictly isolated.'}
                  </p>
                  <div className="flex gap-4 font-mono font-bold mt-2">
                    <span className="text-indigo-800">
                      XGBoost Weight: {(ensembleReport.weights?.xgboost * 100).toFixed(1)}%
                    </span>
                    <span className="text-purple-800">
                      LSTM Weight: {(ensembleReport.weights?.lstm * 100).toFixed(1)}%
                    </span>
                  </div>
                  {ensembleReport.performance_assessment && (
                    <div className="mt-2 pt-2 border-t border-slate-200 font-semibold text-slate-700">
                      <span>Test Assessment: </span>
                      <span className={ensembleReport.performance_assessment.hybrid_beats_xgb_rmse ? 'text-emerald-700' : 'text-slate-800'}>
                        {ensembleReport.performance_assessment.summary}
                      </span>
                    </div>
                  )}
                </div>

                {/* Hybrid Test Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded p-3 space-y-1">
                    <h5 className="font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-2">Hybrid Return Metrics (Test)</h5>
                    <MetricRow label="Test Samples" value={ensembleReport.sample_count} />
                    <MetricRow label="Directional Accuracy" value={`${ensembleReport.test_metrics?.hybrid_ensemble?.directional_accuracy_pct}%`} highlight="text-emerald-700 font-bold" />
                    <MetricRow label="Three-Class Accuracy" value={`${((ensembleReport.test_metrics?.hybrid_ensemble?.classification_accuracy || 0) * 100).toFixed(1)}%`} />
                    <MetricRow label="Return RMSE" value={ensembleReport.test_metrics?.hybrid_ensemble?.return_rmse} />
                    <MetricRow label="Return MAE" value={ensembleReport.test_metrics?.hybrid_ensemble?.return_mae} />
                    <MetricRow label="Macro F1" value={ensembleReport.test_metrics?.hybrid_ensemble?.macro_f1} />
                  </div>
                  <div className="border border-slate-200 rounded p-3 space-y-1">
                    <h5 className="font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-2">Benchmark: Standalone XGBoost (Test)</h5>
                    <MetricRow label="Directional Accuracy" value={`${ensembleReport.test_metrics?.xgboost?.directional_accuracy_pct}%`} highlight="text-indigo-700 font-bold" />
                    <MetricRow label="Three-Class Accuracy" value={`${((ensembleReport.test_metrics?.xgboost?.classification_accuracy || 0) * 100).toFixed(1)}%`} />
                    <MetricRow label="Return RMSE" value={ensembleReport.test_metrics?.xgboost?.return_rmse} />
                    <MetricRow label="Return MAE" value={ensembleReport.test_metrics?.xgboost?.return_mae} />
                    <MetricRow label="Macro F1" value={ensembleReport.test_metrics?.xgboost?.macro_f1} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-slate-400">
                Hybrid evaluation requires both XGBoost and LSTM models to be trained on {selectedSymbol}.
              </div>
            )}
          </div>
        )}

        {/* TAB 5: FEATURE IMPORTANCE */}
        {activeModelTab === 'features' && (
          <div className="space-y-4">
            {featureImportance?.importance ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {Object.entries(featureImportance.importance)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 16)
                  .map(([feat, score], i) => (
                    <div key={feat} className="flex items-center justify-between p-2 bg-slate-50 border border-slate-200 rounded">
                      <span className="font-mono text-slate-700">{i + 1}. {feat}</span>
                      <span className="font-mono font-bold text-indigo-700">{(score * 100).toFixed(2)}%</span>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-slate-400">
                Feature importance available once XGBoost is trained.
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ── PREDICTION TRACKING & REAL-WORLD EVALUATION ─────────────────── */}
      <Card
        title="Prediction Tracking & Real-World Historical Accuracy"
        subtitle="Automatic out-of-sample evaluation as actual market prices become available"
        action={
          <Button
            variant="secondary"
            size="xs"
            icon={RefreshCw}
            disabled={isEvaluating}
            onClick={handleEvaluatePending}
          >
            {isEvaluating ? 'Evaluating...' : 'Evaluate Elapsed Predictions'}
          </Button>
        }
      >
        {predPerformance?.metrics && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded border border-slate-200 text-xs mb-3 font-mono">
            <div>
              <span className="text-slate-500 text-[11px] block">Evaluated Predictions</span>
              <span className="font-bold text-slate-900 text-sm">{predPerformance.metrics.total_evaluated || 0}</span>
            </div>
            <div>
              <span className="text-slate-500 text-[11px] block">Directional Accuracy</span>
              <span className="font-bold text-emerald-700 text-sm">{predPerformance.metrics.directional_accuracy_pct || 0}%</span>
            </div>
            <div>
              <span className="text-slate-500 text-[11px] block">Mean Absolute Error</span>
              <span className="font-bold text-slate-900 text-sm">${predPerformance.metrics.mae || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500 text-[11px] block">Pending Evaluation</span>
              <span className="font-bold text-amber-700 text-sm">{predPerformance.metrics.total_pending || 0}</span>
            </div>
          </div>
        )}

        {predHistory?.history?.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-xs font-mono border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold text-left">
                  <th className="p-2">Model</th>
                  <th className="p-2">Target Date</th>
                  <th className="p-2">Reference Close</th>
                  <th className="p-2">Return-Based Close</th>
                  <th className="p-2">Direct Regression Head</th>
                  <th className="p-2">Pred Return</th>
                  <th className="p-2">Pred Dir</th>
                  <th className="p-2">Actual Close</th>
                  <th className="p-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {predHistory.history.map((h, i) => (
                  <tr key={h._id || i} className="hover:bg-slate-50">
                    <td className="p-2 font-bold text-slate-800">{h.modelType || 'XGBoost'}</td>
                    <td className="p-2">{h.targetCandleDate || h.targetPeriod}</td>
                    <td className="p-2 text-slate-500">{h.referenceClose ? `$${h.referenceClose.toFixed(2)}` : '—'}</td>
                    <td className="p-2 font-semibold text-slate-900">
                      ${(h.returnBasedClose != null ? h.returnBasedClose : h.predictedClose)?.toFixed(2)}
                    </td>
                    <td className="p-2 text-slate-500 font-mono">
                      {h.directClose != null ? `$${h.directClose.toFixed(2)}` : '—'}
                    </td>
                    <td className="p-2 font-semibold text-slate-900">{h.predictedReturn != null ? `${h.predictedReturn >= 0 ? '+' : ''}${h.predictedReturn}%` : '—'}</td>
                    <td className="p-2 font-semibold">{h.predictedDirection}</td>
                    <td className="p-2">{h.actualClose ? `$${h.actualClose.toFixed(2)}` : '—'}</td>
                    <td className="p-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          h.directionCorrect === true
                            ? 'bg-emerald-100 text-emerald-800'
                            : h.directionCorrect === false
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {h.directionCorrect === true ? 'HIT' : h.directionCorrect === false ? 'MISS' : 'PENDING'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-6 text-xs text-slate-400">
            No prediction history recorded yet for {selectedSymbol}. Use "Run Predictions (All)" to generate and track forecasts.
          </div>
        )}
      </Card>
    </div>
  );
}
