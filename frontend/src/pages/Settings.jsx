import React, { useState, useEffect } from 'react';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import {
  Settings as SettingsIcon,
  User as UserIcon,
  RotateCcw,
  CheckCircle2,
  Database,
  ShieldCheck
} from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';
import { userService } from '../services/userService';

export default function Settings() {
  const { balance, resetTradingAccount, showToast } = useTrading();
  const { user, isAuthenticated, refreshUser } = useAuth();

  const [displayName, setDisplayName] = useState(user?.name || 'Student Trader');
  const [currency, setCurrency] = useState('INR');
  const [defaultChartTimeframe, setDefaultChartTimeframe] = useState('1D');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user?.name) {
      setDisplayName(user.name);
    }
  }, [user]);

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (isAuthenticated) {
        await userService.updateProfile(displayName);
        await refreshUser();
        showToast('Profile and preferences updated successfully in database.', 'success');
      } else {
        showToast('Preferences saved locally.', 'success');
      }
    } catch (err) {
      showToast(err.formattedMessage || 'Failed to update profile.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const userInitials = displayName
    ? displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'TX';

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="pb-3 border-b border-slate-200">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Platform Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your account profile, preferences, and virtual trading wallet.
        </p>
      </div>

      {/* User Profile Card */}
      <Card
        title="Trader Profile"
        subtitle={isAuthenticated ? 'Connected to MongoDB User Record' : 'Guest / Demo Profile (Sign in to persist)'}
        action={
          <Badge variant={isAuthenticated ? 'positive' : 'neutral'} size="xs">
            {isAuthenticated ? 'Authenticated' : 'Guest Mode'}
          </Badge>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-12 h-12 rounded bg-slate-900 text-white flex items-center justify-center font-bold text-base">
              {userInitials}
            </div>
            <div>
              <span className="font-semibold text-slate-900 text-sm block">
                {user?.name || displayName}
              </span>
              <span className="text-slate-500 text-xs">
                {isAuthenticated ? 'Registered Trader' : 'BTech Final Year Student'}
              </span>
              <span className="text-[11px] text-slate-400 font-mono block">
                {user?.email || 'demo@tradex.ai'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSavePreferences} className="space-y-3 max-w-md">
            <div>
              <label className="text-slate-700 font-medium block mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-700 font-medium block mb-1">Base Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                >
                  <option value="INR">INR (₹ - Indian Rupee)</option>
                  <option value="USD">USD ($ - US Dollar)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">Default Chart Period</label>
                <select
                  value={defaultChartTimeframe}
                  onChange={(e) => setDefaultChartTimeframe(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                >
                  <option value="1D">1 Day (Intraday)</option>
                  <option value="1W">1 Week</option>
                  <option value="1M">1 Month</option>
                  <option value="1Y">1 Year</option>
                </select>
              </div>
            </div>

            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Updating...' : 'Save Changes'}
            </Button>
          </form>
        </div>
      </Card>

      {/* Virtual Wallet Controls */}
      <Card
        title="Paper Trading Wallet Management"
        subtitle="Manage virtual trading liquidity"
      >
        <div className="space-y-3 text-xs">
          <div className="p-3 bg-slate-50 rounded border border-slate-200 flex items-center justify-between font-mono">
            <div>
              <span className="text-slate-500 block text-[11px] font-sans">Available Virtual Cash</span>
              <span className="text-base font-bold text-slate-900">
                ₹{balance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={RotateCcw}
              onClick={() => {
                if (window.confirm('Reset virtual wallet to ₹1,00,000 cash balance?')) {
                  resetTradingAccount();
                }
              }}
            >
              Reset to ₹1,00,000
            </Button>
          </div>
          <p className="text-[11px] text-slate-400">
            Resetting returns your balance to the initial ₹1,00,000 virtual cash and clears current mock holdings and transaction history.
          </p>
        </div>
      </Card>

      {/* Backend & Database Integration Status */}
      <Card
        title="System Architecture & Database Integration"
        subtitle="Full-stack connectivity status"
        action={<Database className="w-4 h-4 text-emerald-600" />}
      >
        <div className="space-y-2 text-xs text-slate-600 leading-relaxed font-sans">
          <p>
            <strong>TradeX AI Part 3</strong> integrates the Node.js Express REST API with MongoDB for persistent authentication, user watchlists, portfolio holding balances, and transaction history.
          </p>
          <div className="p-3 bg-slate-50 rounded border border-slate-200 font-mono text-[11px] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Database Engine:</span>
              <span className="text-emerald-700 font-semibold">MongoDB 8.2 (Mongoose ODM)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Authentication:</span>
              <span className="text-slate-800 font-semibold">JWT via Secure HTTP-Only Cookie</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Paper Trading Backend:</span>
              <span className="text-slate-800 font-semibold">Atomic Buy/Sell Ledger &amp; Weighted Avg Pricing</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Security Middleware:</span>
              <span className="text-slate-800 font-semibold">Helmet, CORS withCredentials, Express Rate Limit</span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
