import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import { AuthProvider } from './context/AuthContext';
import { WatchlistProvider } from './context/WatchlistContext';
import { TradingProvider } from './context/TradingContext';

// Pages
import Dashboard from './pages/Dashboard';
import Stocks from './pages/Stocks';
import StockDetails from './pages/StockDetails';
import Watchlist from './pages/Watchlist';
import Portfolio from './pages/Portfolio';
import PaperTrading from './pages/PaperTrading';
import Transactions from './pages/Transactions';
import AIAnalyzer from './pages/AIAnalyzer';
import AIAssistant from './pages/AIAssistant';
import Login from './pages/Login';
import Register from './pages/Register';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <AuthProvider>
      <TradingProvider>
        <WatchlistProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<MainLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="stocks" element={<Stocks />} />
                <Route path="stocks/:symbol" element={<StockDetails />} />
                <Route path="watchlist" element={<Watchlist />} />
                <Route path="portfolio" element={<Portfolio />} />
                <Route path="paper-trading" element={<PaperTrading />} />
                <Route path="transactions" element={<Transactions />} />
                <Route path="ai-analyzer" element={<AIAnalyzer />} />
                <Route path="ai-assistant" element={<AIAssistant />} />
                <Route path="settings" element={<Settings />} />
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </WatchlistProvider>
      </TradingProvider>
    </AuthProvider>
  );
}
