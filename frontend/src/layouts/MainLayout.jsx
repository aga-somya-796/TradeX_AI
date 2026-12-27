import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Toast from '../components/common/Toast';
import { useTrading } from '../context/TradingContext';

export default function MainLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { toast, hideToast } = useTrading();

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fa] text-slate-800 antialiased">
      <Navbar onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)} />
      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-7 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>
      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
