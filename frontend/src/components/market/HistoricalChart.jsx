/**
 * HistoricalChart – Renders weekly OHLCV data from Yahoo Finance in a Chart.js line chart.
 * Reads from the FastAPI /api/historical/{symbol} endpoint.
 * If data is not downloaded yet, shows an informative empty state with CTA.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { historicalService } from '../../services/historicalService';
import { BarChart2, AlertCircle, Loader2 } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

const SOURCE_LABEL = 'Yahoo Finance · Daily (1d) · Adjusted Close';

export default function HistoricalChart({ symbol, interval = '1d', onAnalyzeClick }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notAvailable, setNotAvailable] = useState(false);

  const load = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    setNotAvailable(false);
    try {
      const res = await historicalService.getData(symbol, interval);
      setData(res);
    } catch (err) {
      if (err.status === 404) {
        setNotAvailable(true);
      } else {
        setError(err.message || 'Failed to load historical chart data.');
      }
    } finally {
      setLoading(false);
    }
  }, [symbol, interval]);

  useEffect(() => { load(); }, [load]);

  // Allow parent to trigger a reload when download finishes
  useEffect(() => {
    const handler = (e) => { if (e.detail?.symbol === symbol) load(); };
    window.addEventListener('historicalDataReady', handler);
    return () => window.removeEventListener('historicalDataReady', handler);
  }, [symbol, load]);

  if (loading) {
    return (
      <div className="h-48 flex items-center justify-center bg-slate-50 rounded-xl">
        <Loader2 size={20} className="text-indigo-500 animate-spin" />
        <span className="ml-2 text-sm text-slate-500">Loading historical chart...</span>
      </div>
    );
  }

  if (notAvailable) {
    return (
      <div className="rounded-xl border-2 border-dashed border-slate-200 p-8 text-center space-y-3">
        <BarChart2 size={32} className="text-slate-300 mx-auto" />
        <div>
          <p className="text-slate-600 font-medium text-sm">Historical data not yet downloaded</p>
          <p className="text-slate-400 text-xs mt-1">
            Historical data has not been downloaded yet. Click "Analyze Stock" to prepare it.
          </p>
        </div>
        {onAnalyzeClick && (
          <button
            onClick={onAnalyzeClick}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
          >
            Analyze Stock
          </button>
        )}
        <p className="text-[10px] text-slate-400">Source: Yahoo Finance · Interval: Daily (1d)</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex gap-2 items-start">
        <AlertCircle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-red-600 text-sm font-medium">Chart unavailable</p>
          <p className="text-red-500 text-xs mt-0.5">{error}</p>
        </div>
      </div>
    );
  }

  if (!data || !data.data || data.data.length === 0) {
    return (
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center">
        <p className="text-slate-500 text-sm">No chart data available.</p>
      </div>
    );
  }

  const records = data.data;
  const labels = records.map((r) => r.Date);
  const closes = records.map((r) => parseFloat(r.Close));
  const lastClose = closes[closes.length - 1] || 0;
  const firstClose = closes[0] || 0;
  const isPositive = lastClose >= firstClose;

  const chartData = {
    labels,
    datasets: [
      {
        label: `${symbol} Close (Adj.)`,
        data: closes,
        borderColor: isPositive ? '#10b981' : '#ef4444',
        backgroundColor: isPositive ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
        fill: true,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 4,
        borderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        mode: 'index',
        intersect: false,
        callbacks: {
          label: (ctx) => ` $${ctx.parsed.y.toFixed(2)}`,
        },
      },
    },
    scales: {
      x: {
        ticks: {
          font: { size: 10 },
          maxTicksLimit: 12,
          color: '#94a3b8',
        },
        grid: { display: false },
      },
      y: {
        ticks: {
          font: { size: 10 },
          color: '#94a3b8',
          callback: (v) => `$${v.toFixed(0)}`,
        },
        grid: { color: 'rgba(148,163,184,0.1)' },
      },
    },
    interaction: { mode: 'nearest', axis: 'x', intersect: false },
  };

  return (
    <div className="space-y-2">
      <div style={{ height: '280px' }}>
        <Line data={chartData} options={chartOptions} />
      </div>
      <div className="flex items-center justify-between text-[10px] text-slate-400">
        <span>{SOURCE_LABEL}</span>
        <span>
          {records[0]?.Date} – {records[records.length - 1]?.Date} · {records.length} candles
        </span>
      </div>
    </div>
  );
}

