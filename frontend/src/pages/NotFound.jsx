import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button';
import { AlertCircle, Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4 select-none">
      <div className="text-center max-w-sm space-y-4">
        <div className="w-12 h-12 bg-slate-100 rounded flex items-center justify-center mx-auto text-slate-400 border border-slate-200">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold font-mono text-slate-900 tracking-tight">404</h1>
          <h2 className="text-sm font-semibold text-slate-800 mt-1">Page Not Found</h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            The requested trading route does not exist or has been relocated.
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 pt-2">
          <Link to="/">
            <Button variant="primary" size="sm" icon={Home}>
              Return to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

