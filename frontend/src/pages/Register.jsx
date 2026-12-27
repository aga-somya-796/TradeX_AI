import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/Button';
import { Activity, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const navigate = useNavigate();
  const { showToast } = useTrading();
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    if (!fullName.trim()) errs.fullName = 'Full name is required.';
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

    if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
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
      await register(fullName, email, password);
      showToast(`Account created for ${fullName}! Initialized with ₹1,00,000 virtual balance.`, 'success');
      navigate('/');
    } catch (err) {
      setServerError(err.formattedMessage || 'Registration failed. Please try again.');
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
            Create TradeX AI Account
          </h1>
          <p className="text-xs text-slate-500">
            Start learning stock trading with ₹1,00,000 virtual capital.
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
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="text-slate-700 font-medium block mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Somya Agarwal"
              className={`w-full bg-slate-50 border rounded px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white ${
                errors.fullName ? 'border-rose-400' : 'border-slate-300 focus:border-slate-500'
              }`}
            />
            {errors.fullName && (
              <span className="text-rose-600 text-[11px] mt-0.5 block">{errors.fullName}</span>
            )}
          </div>

          <div>
            <label className="text-slate-700 font-medium block mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="trader@domain.com"
              className={`w-full bg-slate-50 border rounded px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white ${
                errors.email ? 'border-rose-400' : 'border-slate-300 focus:border-slate-500'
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
                placeholder="At least 6 characters"
                className={`w-full bg-slate-50 border rounded pl-3 pr-8 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white ${
                  errors.password ? 'border-rose-400' : 'border-slate-300 focus:border-slate-500'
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

          <div>
            <label className="text-slate-700 font-medium block mb-1">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className={`w-full bg-slate-50 border rounded px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white ${
                errors.confirmPassword ? 'border-rose-400' : 'border-slate-300 focus:border-slate-500'
              }`}
            />
            {errors.confirmPassword && (
              <span className="text-rose-600 text-[11px] mt-0.5 block">{errors.confirmPassword}</span>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            className="w-full font-semibold mt-3"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating account...' : 'Register Account'}
          </Button>
        </form>

        {/* Footer */}
        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-slate-900 hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
