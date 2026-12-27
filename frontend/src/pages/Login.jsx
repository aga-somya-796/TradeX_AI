import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/Button';
import { Activity, Eye, EyeOff, Info, AlertCircle } from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { showToast } = useTrading();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    if (!email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errs.email = 'Please enter a valid email format.';
    }

    if (!password) {
      errs.password = 'Password is required.';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await login(email, password);
      showToast('Signed in successfully! Welcome to TradeX AI.', 'success');
      navigate('/');
    } catch (err) {
      setServerError(err.formattedMessage || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded p-6 shadow-xs space-y-5">
        {/* Brand */}
        <div className="text-center space-y-1">
          <div className="w-9 h-9 bg-slate-900 rounded flex items-center justify-center text-white mx-auto">
            <Activity className="w-5 h-5 text-emerald-400" />
          </div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight pt-1">
            Sign In to TradeX AI
          </h1>
          <p className="text-xs text-slate-500">
            Access your virtual paper trading portfolio and AI models.
          </p>
        </div>

        {/* Server Error Alert */}
        {serverError && (
          <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="text-slate-700 font-medium block mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="trader@domain.com"
              className={`w-full bg-slate-50 border rounded px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white ${
                errors.email ? 'border-rose-400 focus:border-rose-500' : 'border-slate-300 focus:border-slate-500'
              }`}
            />
            {errors.email && (
              <span className="text-rose-600 text-[11px] mt-0.5 block">{errors.email}</span>
            )}
          </div>

          <div>
            <label className="text-slate-700 font-medium block mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full bg-slate-50 border rounded pl-3 pr-8 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white ${
                  errors.password ? 'border-rose-400 focus:border-rose-500' : 'border-slate-300 focus:border-slate-500'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {errors.password && (
              <span className="text-rose-600 text-[11px] mt-0.5 block">{errors.password}</span>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-600 pt-0.5">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-0"
              />
              <span>Remember me</span>
            </label>
            <span className="text-slate-400 hover:text-slate-600 cursor-pointer">
              Forgot password?
            </span>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            className="w-full font-semibold mt-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        {/* Footer */}
        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
          Don't have an account?{' '}
          <Link to="/register" className="font-semibold text-slate-900 hover:underline">
            Register for free
          </Link>
        </div>
      </div>
    </div>
  );
}
