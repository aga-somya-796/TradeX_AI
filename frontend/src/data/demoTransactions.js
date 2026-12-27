/**
 * TradeX AI - Initial Demo Transactions Seed
 * Seed records for realistic paper trading history demonstrations.
 */

export const INITIAL_TRANSACTIONS = [
  {
    id: 'TXN-9021',
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    type: 'BUY',
    quantity: 15,
    price: 2950.00,
    total: 44250.00,
    date: '2026-10-28 10:15:32',
    status: 'EXECUTED'
  },
  {
    id: 'TXN-9020',
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd.',
    type: 'BUY',
    quantity: 20,
    price: 1650.00,
    total: 33000.00,
    date: '2026-10-29 11:42:10',
    status: 'EXECUTED'
  },
  {
    id: 'TXN-9019',
    symbol: 'INFY',
    name: 'Infosys Ltd.',
    type: 'BUY',
    quantity: 10,
    price: 1820.00,
    total: 18200.00,
    date: '2026-10-30 14:05:44',
    status: 'EXECUTED'
  }
];

export const INITIAL_HOLDINGS = [
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    quantity: 15,
    avgPrice: 2950.00,
    currentPrice: 2984.50
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd.',
    quantity: 20,
    avgPrice: 1650.00,
    currentPrice: 1682.30
  },
  {
    symbol: 'INFY',
    name: 'Infosys Ltd.',
    quantity: 10,
    avgPrice: 1820.00,
    currentPrice: 1845.20
  }
];

