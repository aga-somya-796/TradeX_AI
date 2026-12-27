/**
 * AnalyzeStockDialog – Confirmation dialog before starting historical data download.
 * Shows stock details, data source info, and a Cancel / Confirm & Analyze choice.
 */

import React from 'react';
import { X, Database, Calendar, BarChart2, AlertCircle } from 'lucide-react';

export default function AnalyzeStockDialog({ isOpen, onClose, onConfirm, stock, loading }) {
  if (!isOpen) return null;

  const name = stock?.name || stock?.companyName || stock?.symbol || 'Unknown';
  const symbol = (stock?.symbol || '').toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close dialog"
      />

      {/* Dialog */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md z-10 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-white font-bold text-lg">
                Analyze {name} ({symbol})?
              </h2>
              <p className="text-indigo-100 text-xs mt-1">
                Prepare historical data before AI analysis
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white/70 hover:text-white transition-colors p-1"
              aria-label="Close"
              disabled={loading}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          <p className="text-slate-600 text-sm leading-relaxed">
            TradeX AI will check and prepare historical stock data before running analysis.
          </p>

          {/* Data info grid */}
          <div className="bg-slate-50 rounded-xl p-4 space-y-3">
            <InfoRow icon={<BarChart2 size={14} className="text-indigo-500" />} label="Stock" value={`${name} (${symbol})`} />
            <InfoRow icon={<Calendar size={14} className="text-indigo-500" />} label="Historical Period" value="10 years" />
            <InfoRow icon={<Database size={14} className="text-indigo-500" />} label="Data Source" value="Yahoo Finance (yfinance)" />
            <InfoRow icon={<BarChart2 size={14} className="text-indigo-500" />} label="Candle Interval" value="Daily (1d)" />
          </div>

          {/* Info note */}
          <div className="flex gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
            <AlertCircle size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-amber-700 text-xs leading-relaxed">
              If a valid dataset already exists, it will be reused. Download only starts if data is missing or outdated.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3 justify-end">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Starting...
              </>
            ) : (
              'Confirm & Analyze'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5 text-slate-500 text-xs">
        {icon}
        <span>{label}</span>
      </div>
      <span className="text-slate-800 text-xs font-medium">{value}</span>
    </div>
  );
}

