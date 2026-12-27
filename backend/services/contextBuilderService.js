/**
 * TradeX AI - Context Builder Service
 * Intelligently retrieves verified real-time financial telemetry, ML predictions,
 * and authenticated user portfolio / transaction state to ground LLM responses.
 */

const http = require('http');
const finnhub = require('./finnhubService');
const Portfolio = require('../models/Portfolio');
const Transaction = require('../models/Transaction');
const { analyzeUserPortfolio } = require('./portfolioAnalysisService');

const ML_SERVICE_HOST = process.env.ML_SERVICE_HOST || '127.0.0.1';
const ML_SERVICE_PORT = parseInt(process.env.ML_SERVICE_PORT || '8000', 10);

// Supported known ticker mappings
const KNOWN_SYMBOLS = {
  APPLE: 'AAPL',
  AAPL: 'AAPL',
  AMAZON: 'AMZN',
  AMZN: 'AMZN',
  NVIDIA: 'NVDA',
  NVDA: 'NVDA',
  TESLA: 'TSLA',
  TSLA: 'TSLA',
  MCDONALDS: 'MCD',
  "MCDONALD'S": 'MCD',
  MCD: 'MCD',
  WALMART: 'WMT',
  WMT: 'WMT',
  MICROSOFT: 'MSFT',
  MSFT: 'MSFT',
  GOOGLE: 'GOOGL',
  ALPHABET: 'GOOGL',
  GOOGL: 'GOOGL',
  GOOG: 'GOOGL',
  META: 'META',
  FACEBOOK: 'META',
  NETFLIX: 'NFLX',
  NFLX: 'NFLX',
};

/**
 * Extracts a stock ticker symbol from text or returns fallback if follow-up pronoun is detected.
 */
function extractStockSymbol(text, fallbackSymbol = null) {
  if (!text || typeof text !== 'string') return fallbackSymbol;

  const upper = text.toUpperCase();

  // 1. Direct regex match on known ticker tokens
  const regex = /\b(AAPL|AMZN|NVDA|TSLA|MCD|WMT|MSFT|GOOGL|GOOG|META|NFLX|INTC|AMD|JPM|BAC|DIS)\b/i;
  const match = text.match(regex);
  if (match) {
    return match[1].toUpperCase();
  }

  // 2. Company name match
  for (const [name, sym] of Object.entries(KNOWN_SYMBOLS)) {
    const wordRegex = new RegExp(`\\b${name}\\b`, 'i');
    if (wordRegex.test(text)) {
      return sym;
    }
  }

  // 3. Pronoun detection: if referring to "it", "its", "this stock", "iske", "isko"
  const pronounRegex = /\b(it|its|this stock|the stock|that stock|iska|iske|isko|ye stock)\b/i;
  if (pronounRegex.test(text) && fallbackSymbol) {
    return fallbackSymbol;
  }

  return null;
}

/**
 * Determines whether user query has specific financial contexts
 */
function detectIntents(text) {
  if (!text) return {};
  const t = text.toLowerCase();

  const isPortfolio = /\b(portfolio|balance|holdings?|invested|investment|profit|loss|p&l|pnl|returns?|net worth|mera portfolio|mere paise|mere shares|mera profit|tips?|suggest|improve|allocation|diversif|risk|hold|sell|buy)\b/i.test(t);
  const isTransaction = /\b(transactions?|orders?|trades?|history|recent buy|recent sell|kya kharida|kya becha)\b/i.test(t);
  const isPrediction = /\b(predict(ion|ions)?|forecast|target|xgboost|lstm|ensemble|hybrid|bhavishya|bearish|bullish|overbought|oversold)\b/i.test(t);
  const isStock = isPrediction || /\b(stock|share|price|quote|chart|candle|cmp|volume|rsi|macd|sma|ema)\b/i.test(t);

  return { isPortfolio, isTransaction, isPrediction, isStock };
}

/**
 * Call Python ML Microservice (FastAPI Port 8000) for hybrid prediction
 */
function callMLServicePrediction(symbol, interval = '1d', timeoutMs = 4000) {
  return new Promise((resolve) => {
    const payload = JSON.stringify({ symbol, interval });
    const req = http.request(
      {
        hostname: ML_SERVICE_HOST,
        port: ML_SERVICE_PORT,
        path: '/api/ml/ensemble/predict',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: timeoutMs,
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c; });
        res.on('end', () => {
          try {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(JSON.parse(raw));
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          }
        });
      }
    );

    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });

    req.write(payload);
    req.end();
  });
}

/**
 * Master context assembly pipeline.
 * Extracts relevant data from Finnhub, MongoDB, and ML service.
 */
async function buildUserContext({ userId, user, message, activeSymbol = null }) {
  const symbol = extractStockSymbol(message, activeSymbol);
  const intents = detectIntents(message);

  const contextData = {};
  const cards = { stock: null, prediction: null, portfolio: null };
  const contextSummaryParts = [];

  // 1. User & Portfolio Context
  if (intents.isPortfolio || intents.isTransaction || /\b(my|mera|mere|meri|portfolio|holdings?|investment|profit|loss|shares|stocks?)\b/i.test(message)) {
    if (userId) {
      try {
        const portfolioAnalysis = await analyzeUserPortfolio(userId, user);
        contextData.portfolioAnalysis = portfolioAnalysis.overview;
        cards.portfolio = portfolioAnalysis.cards.portfolio;
        contextSummaryParts.push(portfolioAnalysis.verifiedContextText);
      } catch (err) {
        console.warn('[ContextBuilder] Portfolio analysis error:', err.message);
      }

      // Recent Transactions
      if (intents.isTransaction || /\b(transactions?|history|trades?)\b/i.test(message)) {
        try {
          const txs = await Transaction.find({ userId })
            .sort({ createdAt: -1 })
            .limit(5);

          if (txs && txs.length > 0) {
            contextData.recentTransactions = txs.map(t => ({
              type: t.type,
              symbol: t.symbol,
              quantity: t.quantity,
              price: t.price,
              totalAmount: t.totalAmount,
              date: t.createdAt.toISOString().slice(0, 10),
            }));

            contextSummaryParts.push(
              `[RECENT TRANSACTIONS]\n` +
              txs.map(t => `- ${t.type} ${t.quantity} ${t.symbol} @ ₹${t.price} on ${t.createdAt.toISOString().slice(0, 10)}`).join('\n') + '\n'
            );
          }
        } catch (err) {
          console.warn('[ContextBuilder] Transaction context error:', err.message);
        }
      }
    } else {
      // Unauthenticated user asking about personal portfolio
      contextSummaryParts.push(
        `[AUTHENTICATION REQUIRED FOR PERSONAL PORTFOLIO DATA]\n` +
        `- User Status: Not currently signed in.\n` +
        `- DIRECTIVE FOR ASSISTANT: Politely explain to the user that their paper-trading portfolio is securely saved under their TradeX AI account. Ask them to sign in or create an account in the top navigation bar to view their live holdings, analyze their profit/loss, and receive personalized investment tips.\n`
      );
    }
  }

  // 2. Real-Time Stock Context (Finnhub)
  if (symbol) {
    try {
      const quote = await finnhub.getQuote(symbol).catch(() => null);
      let profile = null;
      if (quote) {
        profile = await finnhub.getProfile(symbol).catch(() => null);
        contextData.stockQuote = {
          symbol: quote.symbol,
          companyName: profile ? profile.name : symbol,
          currentPrice: quote.price,
          open: quote.open,
          high: quote.high,
          low: quote.low,
          prevClose: quote.prevClose,
          change: quote.change,
          pctChange: quote.pctChange,
          timestamp: quote.timestamp,
        };

        cards.stock = {
          symbol: quote.symbol,
          companyName: profile ? profile.name : symbol,
          price: quote.price,
          change: quote.change,
          pctChange: quote.pctChange,
          high: quote.high,
          low: quote.low,
          prevClose: quote.prevClose,
        };

        contextSummaryParts.push(
          `[VERIFIED REAL-TIME STOCK QUOTE (Finnhub)]\n` +
          `- Symbol: ${quote.symbol} (${profile ? profile.name : symbol})\n` +
          `- Current Market Price: $${quote.price}\n` +
          `- Today's Change: ${quote.change >= 0 ? '+' : ''}${quote.change} (${quote.pctChange >= 0 ? '+' : ''}${quote.pctChange}%)\n` +
          `- Day High: $${quote.high} | Day Low: $${quote.low} | Open: $${quote.open} | Prev Close: $${quote.prevClose}\n` +
          `- Quote Timestamp: ${quote.timestamp}\n`
        );
      }
    } catch (err) {
      console.warn('[ContextBuilder] Finnhub quote error:', err.message);
    }

    // 3. Quantitative ML Predictions (XGBoost, LSTM, Hybrid Ensemble)
    try {
      const mlPred = await callMLServicePrediction(symbol, '1d');
      if (mlPred && mlPred.status === 'success') {
        contextData.mlPrediction = mlPred;
        const hybrid = mlPred.hybrid_ensemble || {};
        const xgb = mlPred.xgboost || {};
        const lstm = mlPred.lstm || {};

        cards.prediction = {
          symbol,
          direction: hybrid.predicted_direction || 'NEUTRAL',
          predictedClose: hybrid.predicted_close || null,
          predictedReturnPct: hybrid.predicted_return_pct || null,
          modelAgreement: mlPred.model_agreement || null,
          xgboostDirection: xgb.predicted_direction || null,
          lstmDirection: lstm.predicted_direction || null,
          weights: mlPred.ensemble_weights || null,
          targetDate: hybrid.target_date || 'Next Trading Day',
        };

        contextSummaryParts.push(
          `[VERIFIED TRADEX ML MODEL PREDICTIONS]\n` +
          `- Stock: ${symbol}\n` +
          `- Target Horizon: ${hybrid.target_date || 'Next Trading Day'}\n` +
          `- Hybrid Ensemble Forecast: ${hybrid.predicted_direction} (Est. Price: $${hybrid.predicted_close || 'N/A'}, Est. Return: ${hybrid.predicted_return_pct || '0'}%)\n` +
          `- Standalone XGBoost: ${xgb.predicted_direction || 'N/A'} (Close: $${xgb.predicted_close || 'N/A'})\n` +
          `- Standalone PyTorch LSTM: ${lstm.predicted_direction || 'N/A'} (Close: $${lstm.predicted_close || 'N/A'})\n` +
          `- Model Agreement Status: ${mlPred.model_agreement || 'N/A'}\n` +
          `- Ensemble Validation Weights: XGBoost=${mlPred.ensemble_weights?.xgboost || 0.95}, LSTM=${mlPred.ensemble_weights?.lstm || 0.05}\n` +
          `[Notice: Remind user that ML predictions are statistical estimations and not financial guarantees.]\n`
        );
      }
    } catch (err) {
      console.warn('[ContextBuilder] ML prediction context error:', err.message);
    }
  }

  const verifiedContextText = contextSummaryParts.join('\n');

  return {
    symbol,
    intents,
    contextData,
    cards,
    verifiedContextText: verifiedContextText.trim() || null,
  };
}

module.exports = {
  extractStockSymbol,
  detectIntents,
  buildUserContext,
};

