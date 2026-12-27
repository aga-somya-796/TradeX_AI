import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  Legend
);

export default function StockLineChart({
  labels = [],
  data = [],
  currency = '₹',
  isPositive = true,
  height = 240,
}) {
  const primaryColor = isPositive ? '#059669' : '#dc2626'; // emerald-600 or rose-600
  const bgGradientColor = isPositive ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)';

  const chartData = {
    labels: labels.length === data.length ? labels : data.map((_, i) => `#${i + 1}`),
    datasets: [
      {
        data: data,
        borderColor: primaryColor,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: primaryColor,
        pointHoverBorderColor: '#ffffff',
        pointHoverBorderWidth: 2,
        tension: 0.25,
        fill: true,
        backgroundColor: (context) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, height);
          gradient.addColorStop(0, bgGradientColor);
          gradient.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
          return gradient;
        },
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        enabled: true,
        backgroundColor: '#0f172a',
        titleFont: { size: 11, family: 'Inter, sans-serif' },
        bodyFont: { size: 12, family: 'JetBrains Mono, monospace', weight: 'bold' },
        padding: 8,
        displayColors: false,
        callbacks: {
          label: (context) => {
            const val = context.parsed.y;
            return `${currency}${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: true,
          color: '#f1f5f9',
          drawBorder: false,
        },
        ticks: {
          color: '#94a3b8',
          font: { size: 10, family: 'JetBrains Mono, monospace' },
          maxTicksLimit: 8,
        },
      },
      y: {
        position: 'right',
        grid: {
          display: true,
          color: '#f1f5f9',
          drawBorder: false,
        },
        ticks: {
          color: '#94a3b8',
          font: { size: 10, family: 'JetBrains Mono, monospace' },
          callback: (value) => `${currency}${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
        },
      },
    },
    interaction: {
      intersect: false,
      mode: 'index',
    },
  };

  return (
    <div style={{ height: `${height}px` }} className="w-full">
      <Line data={chartData} options={options} />
    </div>
  );
}

