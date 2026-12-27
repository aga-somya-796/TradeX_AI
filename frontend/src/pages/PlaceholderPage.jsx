import React from 'react';
import Card from '../components/Card';
import { Layers } from 'lucide-react';

export default function PlaceholderPage({ title, description, phase, features = [] }) {
  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-slate-200">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>

      <Card
        title="Module Architecture Status"
        subtitle={`Scheduled for development in ${phase}`}
      >
        <div className="py-8 px-4 text-center max-w-lg mx-auto space-y-4">
          <div className="w-12 h-12 bg-slate-100 rounded flex items-center justify-center mx-auto text-slate-500 border border-slate-200">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{title} Module Foundation Ready</h3>
            <p className="text-xs text-slate-500 mt-1">
              This route and navigation entry is scaffolded in Part 1. Full functional implementation and API data bindings are planned for <strong className="text-slate-800">{phase}</strong>.
            </p>
          </div>

          {features.length > 0 && (
            <div className="text-left bg-slate-50 p-4 rounded border border-slate-200 mt-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-2">
                Planned Features:
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {features.map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

