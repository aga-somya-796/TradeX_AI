import React from 'react';

/**
 * Reusable Badge Component
 * Minimalist color-coded indicator for categories and statuses.
 */
export default function Badge({
  children,
  variant = 'default',
  size = 'sm',
  className = ''
}) {
  const variants = {
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    negative: 'bg-rose-50 text-rose-700 border-rose-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    info: 'bg-blue-50 text-blue-700 border-blue-200',
    neutral: 'bg-slate-50 text-slate-600 border-slate-200',
    dark: 'bg-slate-900 text-white border-slate-900',
  };

  const sizes = {
    xs: 'text-[10px] px-1.5 py-0.2',
    sm: 'text-[11px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
  };

  return (
    <span
      className={`inline-flex items-center font-mono font-medium rounded border ${variants[variant] || variants.default} ${sizes[size] || sizes.sm} ${className}`}
    >
      {children}
    </span>
  );
}

