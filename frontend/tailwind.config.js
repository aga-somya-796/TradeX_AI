/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        trade: {
          bg: '#f8f9fa',
          surface: '#ffffff',
          charcoal: '#1a1f2c',
          muted: '#64748b',
          border: '#e2e8f0',
          hover: '#f1f5f9',
          positive: '#10b981',
          'positive-subtle': '#ecfdf5',
          negative: '#ef4444',
          'negative-subtle': '#fef2f2',
          primary: '#0f172a',
          accent: '#2563eb'
        }
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif'
        ],
        mono: [
          '"JetBrains Mono"',
          'Consolas',
          'Menlo',
          'Monaco',
          'monospace'
        ]
      }
    },
  },
  plugins: [],
}

