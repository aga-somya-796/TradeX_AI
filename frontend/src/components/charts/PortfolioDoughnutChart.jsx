import React from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend);

const PALETTE = [
  '#0f172a', // slate-900
  '#2563eb', // blue-600
  '#059669', // emerald-600
  '#d97706', // amber-600
  '#7c3aed', // violet-600
  '#0891b2', // cyan-600
  '#e11d48', // rose-600
];

export default function PortfolioDoughnutChart({ holdings = [], cash = 0, height = 220 }) {
  if (holdings.length === 0 && cash <= 0) {
    return (
      <div style={{ height: `${height}px` }} className="flex items-center justify-center text-xs text-slate-400 italic">
        No holdings allocated yet.
      </div>
    );
  }

  const labels = holdings.map((h) => h.symbol);
  const dataValues = holdings.map((h) => h.currentVal);

  if (cash > 0) {
    labels.push('Cash (Wallet)');
    dataValues.push(cash);
  }

  const chartData = {
    labels,
    datasets: [
      {
        data: dataValues,
        backgroundColor: PALETTE.slice(0, labels.length),
        borderWidth: 1,
        borderColor: '#ffffff',
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: {
        position: 'right',
        labels: {
          boxWidth: 10,
          font: { size: 11, family: 'Inter, sans-serif' },
          color: '#334155',
          padding: 10,
        },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 8,
        titleFont: { size: 11, family: 'Inter, sans-serif' },
        bodyFont: { size: 12, family: 'JetBrains Mono, monospace' },
        callbacks: {
          label: (context) => {
            const val = context.parsed;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
            return ` ₹${val.toLocaleString('en-IN', { maximumFractionDigits: 0 })} (${pct}%)`;
          },
        },
      },
    },
  };

  return (
    <div style={{ height: `${height}px` }} className="w-full">
      <Doughnut data={chartData} options={options} />
    </div>
  );
}

