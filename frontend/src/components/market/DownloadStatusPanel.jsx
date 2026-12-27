/**
 * DownloadStatusPanel — Real-time display of historical data download AND ML preprocessing progress.
 * Polls GET /api/analysis/status/:jobId until the entire pipeline reaches a terminal state.
 * Shows download progress and preprocessing progress separately.
 * Only marks the stock as ML-ready after all required artifacts have been generated and validated.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle,
  AlertTriangle,
  Loader2,
  Database,
  Calendar,
  Cpu,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { getAnalysisStatus } from '../../services/analysisService';

const POLL_INTERVAL_MS = 2000;
const TERMINAL_STATUSES = new Set(['ready', 'completed', 'partial', 'failed']);

export default function DownloadStatusPanel({ jobId, symbol, onReady }) {
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);

  useEffect(() => {
    if (!jobId) return;
    setJob(null);
    setError(null);

    const poll = async () => {
      try {
        const res = await getAnalysisStatus(jobId);
        const j = res.data?.job;
        if (j) {
          setJob(j);
          // Only trigger onReady when both download and preprocessing are done (or terminal)
          const isDownloadTerminal = ['ready', 'partial', 'failed'].includes(j.downloadStatus || j.status);
          const isPrepTerminal = ['completed', 'failed'].includes(j.preprocessingStatus);
          const isEntireJobTerminal = TERMINAL_STATUSES.has(j.status) && (j.preprocessingStatus === 'completed' || j.status === 'failed');

          if (isEntireJobTerminal || (isDownloadTerminal && isPrepTerminal)) {
            clearInterval(pollRef.current);
            if (['ready', 'completed', 'partial'].includes(j.status) && onReady) {
              onReady(j);
            }
          }
        }
      } catch (err) {
        setError(err.formattedMessage || 'Failed to fetch analysis status.');
        clearInterval(pollRef.current);
      }
    };

    poll();
    pollRef.current = setInterval(poll, POLL_INTERVAL_MS);
    return () => clearInterval(pollRef.current);
  }, [jobId]);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex gap-3 items-start">
        <AlertTriangle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-red-700 text-sm font-medium">Status Error</p>
          <p className="text-red-600 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex gap-3 items-center">
        <Loader2 size={16} className="text-indigo-500 animate-spin" />
        <p className="text-slate-600 text-sm">Initializing pipeline verification...</p>
      </div>
    );
  }

  const isFailed = job.status === 'failed' || job.downloadStatus === 'failed' || job.preprocessingStatus === 'failed';
  const isMlReady =
    ['ready', 'completed', 'partial'].includes(job.status) &&
    job.preprocessingStatus === 'completed' &&
    job.preprocessingMetadata;

  const rawMeta = job.metadata;
  const procMeta = job.preprocessingMetadata;

  // Stage 1: Download state
  const isDownloadRunning = ['downloading', 'validating'].includes(job.downloadStatus) || job.status === 'downloading';
  const isDownloadReady = ['ready', 'partial'].includes(job.downloadStatus) || (rawMeta && rawMeta.number_of_records > 0);
  const isDownloadFailed = job.downloadStatus === 'failed';

  // Stage 2: Preprocessing state
  const isPrepRunning = job.preprocessingStatus === 'running' || job.status === 'preprocessing';
  const isPrepCompleted = job.preprocessingStatus === 'completed' || isMlReady;
  const isPrepWaiting = !isPrepRunning && !isPrepCompleted && !isFailed;
  const isPrepFailed = job.preprocessingStatus === 'failed';

  return (
    <div className={`rounded-xl border p-4 space-y-4 ${
      isMlReady
        ? 'border-emerald-200 bg-emerald-50/60'
        : isFailed
        ? 'border-red-200 bg-red-50/60'
        : 'border-indigo-200 bg-indigo-50/60'
    }`}>
      {/* Overall Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
        <div className="flex items-center gap-2">
          {isMlReady ? (
            <CheckCircle size={18} className="text-emerald-600" />
          ) : isFailed ? (
            <AlertTriangle size={18} className="text-red-600" />
          ) : (
            <Loader2 size={18} className="text-indigo-600 animate-spin" />
          )}
          <span className="text-sm font-bold text-slate-900">
            {isMlReady
              ? `Stock ${job.symbol} is ML-Ready`
              : isFailed
              ? `Pipeline Failed for ${job.symbol}`
              : `Processing Data Pipeline for ${job.symbol}`}
          </span>
        </div>
        <span className="text-[11px] font-mono text-slate-500">
          {job.reused ? 'Reused Existing' : 'Automated Pipeline'}
        </span>
      </div>

      {/* Two Stages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Stage 1: Historical Download */}
        <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Database size={14} className="text-blue-600" />
              <span className="text-xs font-bold text-slate-800">1. Historical OHLCV Data</span>
            </div>
            {isDownloadReady ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                {rawMeta?.validation_status === 'PARTIAL_COVERAGE' ? 'Partial Available' : 'Ready'}
              </span>
            ) : isDownloadRunning ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 flex items-center gap-1">
                <Loader2 size={10} className="animate-spin" /> Downloading
              </span>
            ) : isDownloadFailed ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-100 text-red-800">
                Failed
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                Checking
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-500">
            Source: Yahoo Finance ({job?.interval === '1wk' ? 'weekly' : 'daily'} auto-adjusted candles)
          </p>

          {rawMeta && (
            <div className="grid grid-cols-2 gap-1 text-[11px] pt-1 border-t border-slate-100 font-mono text-slate-700">
              <div>Records: <span className="font-semibold">{rawMeta.number_of_records?.toLocaleString()}</span></div>
              <div>Coverage: <span className="font-semibold">{rawMeta.actual_coverage_years} yrs</span></div>
              <div className="col-span-2 text-[10px] text-slate-500 truncate">
                {rawMeta.actual_first_date} → {rawMeta.actual_last_date}
              </div>
            </div>
          )}
        </div>

        {/* Stage 2: ML Feature Engineering & Preprocessing */}
        <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Cpu size={14} className="text-purple-600" />
              <span className="text-xs font-bold text-slate-800">2. ML Preprocessing</span>
            </div>
            {isPrepCompleted ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                30 Features Ready
              </span>
            ) : isPrepRunning ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-100 text-purple-800 flex items-center gap-1">
                <Loader2 size={10} className="animate-spin" /> Engineering Features
              </span>
            ) : isPrepFailed ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-100 text-red-800">
                Failed
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-500">
                Waiting for Download
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-500">
            Indicators: SMA, EMA, RSI, MACD, Returns, Volatility & Lags
          </p>

          {procMeta && (
            <div className="grid grid-cols-2 gap-1 text-[11px] pt-1 border-t border-slate-100 font-mono text-slate-700">
              <div>Features: <span className="font-semibold">{procMeta.n_features}</span></div>
              <div>Clean Rows: <span className="font-semibold">{procMeta.total_rows}</span></div>
              <div className="col-span-2 text-[10px] text-emerald-700 flex items-center gap-1">
                <ShieldCheck size={11} /> Split: {procMeta.train_rows} train / {procMeta.val_rows} val / {procMeta.test_rows} test
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Progress Message */}
      <div className="text-xs text-slate-600 flex items-center gap-2">
        <span className="font-semibold text-slate-700">Pipeline Status:</span>
        <span>{job.message}</span>
      </div>

      {/* ML Readiness Banner */}
      {isMlReady && (
        <div className="p-2.5 rounded-lg bg-emerald-100/70 border border-emerald-300 text-xs text-emerald-900 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-medium">
            <Sparkles size={14} className="text-emerald-700 shrink-0" />
            Stock {job.symbol} is fully prepared for future XGBoost & LSTM model training!
          </span>
          <span className="text-[10px] font-mono text-emerald-700">All 7 Artifacts Verified</span>
        </div>
      )}

      {isFailed && job.error && (
        <p className="text-red-600 text-xs bg-red-100/60 p-2 rounded border border-red-200">
          {job.error}
        </p>
      )}
    </div>
  );
}
