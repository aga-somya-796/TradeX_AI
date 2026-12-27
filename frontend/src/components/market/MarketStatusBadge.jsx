/**
 * MarketStatusBadge – Displays US market open/closed status from Finnhub.
 */

import React, { useEffect, useState } from 'react';
import { marketService } from '../../services/marketService';

export default function MarketStatusBadge() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    marketService.getMarketStatus()
      .then((res) => setStatus(res.data?.data))
      .catch(() => setError(true));
  }, []);

  if (error || !status) {
    return null; // Silently hide if Finnhub key is not configured
  }

  return (
    <div className="flex items-center gap-1.5">
      <span className={`inline-block w-2 h-2 rounded-full ${status.isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
      <span className="text-xs text-slate-600 font-medium">
        US Market {status.isOpen ? 'Open' : 'Closed'}
      </span>
      {status.holiday && (
        <span className="text-[10px] text-slate-400">· {status.holiday}</span>
      )}
    </div>
  );
}

