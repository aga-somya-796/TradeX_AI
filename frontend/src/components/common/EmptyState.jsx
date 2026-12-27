import React from 'react';
import { HelpCircle } from 'lucide-react';
import Button from '../Button';

export default function EmptyState({
  icon: Icon = HelpCircle,
  title = 'No records found',
  description = 'There are no items to display at this moment.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="py-12 px-4 text-center max-w-sm mx-auto select-none">
      <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center mx-auto text-slate-400 mb-3 border border-slate-200">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

