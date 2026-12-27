import React from 'react';

/**
 * Reusable Card Component
 * Crisp thin-bordered financial container with minimal elevation.
 */
export default function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
  headerClassName = '',
  footer,
}) {
  return (
    <div className={`bg-white border border-slate-200 rounded shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>
      {(title || subtitle || action) && (
        <div className={`px-4 py-3 border-b border-slate-100 flex items-center justify-between ${headerClassName}`}>
          <div>
            {title && <h3 className="text-sm font-semibold text-slate-900 tracking-tight">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="flex items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={`p-4 ${bodyClassName}`}>
        {children}
      </div>
      {footer && (
        <div className="px-4 py-2.5 bg-slate-50/60 border-t border-slate-100 text-xs text-slate-500 rounded-b">
          {footer}
        </div>
      )}
    </div>
  );
}

