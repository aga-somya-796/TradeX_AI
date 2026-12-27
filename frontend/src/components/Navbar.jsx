import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Activity,
  ShieldCheck,
  Bell,
  ChevronDown,
  Menu,
  User as UserIcon,
  Settings as SettingsIcon,
  RotateCcw,
  LogOut,
  LogIn,
  TrendingUp
} from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';
import { DEMO_STOCKS } from '../data/demoStocks';

export default function Navbar({ onToggleMobileMenu }) {
  const { balance, resetTradingAccount, showToast } = useTrading();
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const searchResults = searchQuery.trim()
    ? DEMO_STOCKS.filter(
        (s) =>
          s.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.name.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, 5)
    : [];

  const handleSelectStock = (symbol) => {
    setSearchQuery('');
    setIsSearchOpen(false);
    navigate(`/stocks/${symbol}`);
  };

  const handleLogout = async () => {
    setIsProfileOpen(false);
    await logout();
    showToast('You have been logged out.', 'info');
    navigate('/login');
  };

  const userInitials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'TX';

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-3 sm:px-4 flex items-center justify-between sticky top-0 z-30 select-none">
      {/* Brand & Market Status & Mobile Toggle */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="p-1.5 text-slate-600 hover:text-slate-900 md:hidden rounded hover:bg-slate-100"
          aria-label="Toggle Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-7 h-7 bg-slate-900 rounded flex items-center justify-center text-white group-hover:bg-slate-800 transition-colors">
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline">
            <span className="font-bold text-sm tracking-tight text-slate-900">TradeX</span>
            <span className="text-xs font-mono ml-1 px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded border border-slate-200 font-semibold">
              AI
            </span>
          </div>
        </Link>

        <div className="hidden lg:flex items-center gap-1.5 pl-3 border-l border-slate-200 text-xs text-slate-500">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-medium text-slate-700">Market Open</span>
          <span className="text-[11px] text-slate-400 font-mono">| NSE Demo Session</span>
        </div>
      </div>

      {/* Center Search Input with Instant Dropdown */}
      <div className="flex-1 max-w-md mx-3 relative">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            onFocus={() => setIsSearchOpen(true)}
            placeholder="Search stock by symbol or company (e.g. RELIANCE, TCS)..."
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:bg-white transition-colors"
          />
        </div>

        {/* Search Results Dropdown */}
        {isSearchOpen && searchQuery.trim() && (
          <div
            className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded shadow-lg z-50 overflow-hidden divide-y divide-slate-100"
            onMouseLeave={() => setIsSearchOpen(false)}
          >
            {searchResults.length === 0 ? (
              <div className="p-3 text-xs text-slate-400 text-center italic">
                No matching demo stocks found.
              </div>
            ) : (
              searchResults.map((stock) => (
                <div
                  key={stock.symbol}
                  onClick={() => handleSelectStock(stock.symbol)}
                  className="p-2.5 hover:bg-slate-50 cursor-pointer flex items-center justify-between text-xs transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
                    <div>
                      <span className="font-semibold text-slate-900 font-mono">{stock.symbol}</span>
                      <span className="text-[11px] text-slate-500 block truncate max-w-[200px]">{stock.name}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-semibold text-slate-900">
                      ₹{stock.price.toFixed(2)}
                    </span>
                    <span
                      className={`text-[10px] font-mono block ${
                        stock.pctChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {stock.pctChange >= 0 ? '+' : ''}{stock.pctChange.toFixed(2)}%
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right System Indicators & Profile */}
      <div className="flex items-center gap-2.5">
        <Link
          to="/paper-trading"
          className="flex items-center gap-1.5 text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 rounded border border-slate-200 font-mono transition-colors"
          title="Virtual Paper Trading Wallet"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="hidden sm:inline text-slate-500 font-sans text-[11px]">Wallet:</span>
          <span className="font-semibold text-slate-900">₹{balance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
        </Link>

        {/* Notifications Icon (UI Only) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            aria-label="Notifications"
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 absolute top-1 right-1" />
          </button>

          {isNotificationsOpen && (
            <div
              className="absolute right-0 top-full mt-1.5 w-64 bg-white border border-slate-200 rounded shadow-md z-50 p-3 text-xs"
              onMouseLeave={() => setIsNotificationsOpen(false)}
            >
              <div className="font-semibold text-slate-800 pb-2 border-b border-slate-100 mb-2">
                Simulated Alerts
              </div>
              <div className="space-y-2 text-slate-600">
                <div className="text-[11px] p-2 bg-emerald-50 text-emerald-800 rounded border border-emerald-100">
                  <span className="font-semibold block">Backend Connected</span>
                  Node.js + MongoDB persistence active on port 5000.
                </div>
                <div className="text-[11px] p-2 bg-slate-50 text-slate-700 rounded border border-slate-100">
                  <span className="font-semibold block">Virtual Wallet Initialized</span>
                  Paper trading orders update holdings in MongoDB.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu / Auth Button */}
        {isAuthenticated ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded hover:bg-slate-50 transition-colors"
            >
              <div className="w-7 h-7 rounded bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                {userInitials}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-800 leading-tight truncate max-w-[100px]">
                  {user?.name || 'Trader'}
                </p>
              </div>
              <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:block" />
            </button>

            {isProfileOpen && (
              <div
                className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-slate-200 rounded shadow-md z-50 py-1 divide-y divide-slate-100 text-xs"
                onMouseLeave={() => setIsProfileOpen(false)}
              >
                <div className="px-3 py-2">
                  <p className="font-semibold text-slate-800 truncate">{user?.name || 'Trader'}</p>
                  <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
                </div>
                <div className="py-1">
                  <Link
                    to="/portfolio"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                  >
                    <UserIcon className="w-3.5 h-3.5" />
                    My Portfolio
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                  >
                    <SettingsIcon className="w-3.5 h-3.5" />
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      if (window.confirm('Reset virtual paper trading wallet to initial ₹1,00,000 capital?')) {
                        resetTradingAccount();
                      }
                    }}
                    className="w-full text-left flex items-center gap-2 px-3 py-1.5 text-amber-700 hover:bg-amber-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Wallet
                  </button>
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left flex items-center gap-2 px-3 py-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <Link
            to="/login"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded text-xs font-semibold hover:bg-slate-800 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </Link>
        )}
      </div>
    </header>
  );
}
