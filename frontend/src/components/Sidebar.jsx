import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  TrendingUp,
  Bookmark,
  Briefcase,
  ArrowLeftRight,
  ReceiptText,
  BrainCircuit,
  BotMessageSquare,
  Settings,
  X
} from 'lucide-react';

const navigationItems = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Stocks', path: '/stocks', icon: TrendingUp },
  { name: 'Watchlist', path: '/watchlist', icon: Bookmark },
  { name: 'Portfolio', path: '/portfolio', icon: Briefcase },
  { name: 'Paper Trading', path: '/paper-trading', icon: ArrowLeftRight },
  { name: 'Transactions', path: '/transactions', icon: ReceiptText },
  { name: 'AI Analyzer', path: '/ai-analyzer', icon: BrainCircuit, badge: 'ML' },
  { name: 'AI Assistant', path: '/ai-assistant', icon: BotMessageSquare, badge: 'Qwen' },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 z-40 md:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed md:sticky top-14 left-0 h-[calc(100vh-3.5rem)] w-56 bg-white border-r border-slate-200 flex flex-col justify-between z-40 transition-transform duration-200 ease-in-out md:translate-x-0 select-none ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Navigation Section */}
        <div className="p-3 overflow-y-auto">
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Navigation
            </span>
            <button
              onClick={onClose}
              className="md:hidden p-1 text-slate-400 hover:text-slate-700"
              aria-label="Close Sidebar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <nav className="space-y-0.5">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => onClose && onClose()}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-2.5 py-2 rounded text-xs transition-colors duration-100 ${
                      isActive
                        ? 'bg-slate-100 text-slate-900 font-semibold border-l-2 border-slate-900'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-slate-500" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] px-1.5 py-0.2 bg-slate-100 text-slate-600 border border-slate-200 rounded font-mono font-medium">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* System Stack / Simulation Info Footer */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold px-2 mb-1.5">
            Trading Engine
          </div>
          <div className="space-y-1 text-[11px] text-slate-600 px-2 font-mono">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Mode</span>
              <span className="text-emerald-700 bg-emerald-50 px-1 rounded text-[10px] font-medium">
                Simulation
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Order Routing</span>
              <span className="text-slate-700 bg-slate-100 px-1 rounded text-[10px] font-medium">
                Virtual
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">ML Forecasts</span>
              <span className="text-blue-700 bg-blue-50 px-1 rounded text-[10px] font-medium">
                XGBoost + LSTM
              </span>
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-slate-200/60 px-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Part 2: Frontend</span>
            <span className="text-[10px] font-mono bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
              Active
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
