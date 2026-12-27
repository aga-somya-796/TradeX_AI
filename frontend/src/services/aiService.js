/**
 * TradeX AI - AI & Quantitative Analytics Service
 * Provides educational predictions and conversational financial tutoring
 * with persistent multi-turn conversations and contextual market grounding.
 */

import { DEMO_STOCKS } from '../data/demoStocks';
import api from './api';

export const aiService = {
  /**
   * Quantitative Stock Prediction (Demo Interface for Parts 7 & 8)
   */
  analyzeStock: (symbol) => {
    const stock = DEMO_STOCKS.find((s) => s.symbol === symbol) || DEMO_STOCKS[0];
    const isBullish = stock.pctChange >= 0;

    const basePrice = stock.price;
    const direction = isBullish ? 'BULLISH' : 'BEARISH';
    const trend = isBullish ? 'Upward' : 'Downward';
    const xgboostConfidence = isBullish ? 76.4 : 68.2;

    const deltaPct = isBullish ? 0.018 : -0.015;
    const lstmNextDay = Number((basePrice * (1 + deltaPct)).toFixed(2));
    const lstm5Day = Number((basePrice * (1 + deltaPct * 2.2)).toFixed(2));

    return {
      symbol: stock.symbol,
      name: stock.name,
      currentPrice: stock.price,
      direction,
      trend,
      xgboost: {
        modelName: 'XGBoost Multi-Feature Classifier',
        prediction: direction,
        confidence: xgboostConfidence,
        featureWeights: [
          { feature: 'RSI (14)', weight: '28%' },
          { feature: '20-Day EMA Spread', weight: '24%' },
          { feature: 'MACD Histogram', weight: '19%' },
          { feature: 'Volume Spike Ratio', weight: '16%' },
          { feature: 'Historical Volatility', weight: '13%' },
        ],
        signal: isBullish ? 'Accumulate on dips' : 'Tighten stop-loss',
      },
      lstm: {
        modelName: 'PyTorch Deep LSTM Sequence Forecaster',
        lookbackDays: 20,
        forecastWindow: '1 - 5 Days',
        nextDayEstimate: lstmNextDay,
        projectedChange: `${isBullish ? '+' : ''}${(deltaPct * 100).toFixed(2)}%`,
        target5Day: lstm5Day,
        mseScore: '0.0024 (Training Sample)',
        predictedTrajectory: [
          basePrice,
          basePrice * (1 + deltaPct * 0.3),
          basePrice * (1 + deltaPct * 0.7),
          lstmNextDay,
          basePrice * (1 + deltaPct * 1.5),
          lstm5Day,
        ],
      },
      technical: stock.technical,
      explanation: isBullish
        ? `${stock.name} is demonstrating positive momentum above its 20-Day EMA (₹${stock.technical.ema20.toFixed(2)}). The RSI of ${stock.technical.rsi} indicates healthy buying momentum without being overextended.`
        : `${stock.name} is trading below short-term resistance levels. The MACD histogram indicates negative divergence (${stock.technical.macd}).`,
    };
  },

  /**
   * Conversational Assistant powered by Qwen2.5-3B via Express -> FastAPI (Port 8001)
   */
  askAssistant: async (message, options = {}) => {
    const payload = {
      message: message.trim(),
      symbol: options.symbol || null,
      conversation_id: options.conversationId || null,
    };
    const response = await api.post('/assistant/chat', payload);
    return response.data;
  },

  /**
   * Get AI Assistant microservice operational state and model readiness
   */
  getAssistantHealth: async () => {
    const response = await api.get('/assistant/health');
    return response.data;
  },

  /**
   * List all user conversation threads
   */
  getConversations: async () => {
    const response = await api.get('/assistant/conversations');
    return response.data;
  },

  /**
   * Create a new conversation thread
   */
  createConversation: async (title = 'New Conversation', symbol = null) => {
    const response = await api.post('/assistant/conversations', { title, symbol });
    return response.data;
  },

  /**
   * Retrieve full messages of a conversation
   */
  getConversation: async (id) => {
    const response = await api.get(`/assistant/conversations/${id}`);
    return response.data;
  },

  /**
   * Rename conversation title
   */
  renameConversation: async (id, title) => {
    const response = await api.patch(`/assistant/conversations/${id}`, { title });
    return response.data;
  },

  /**
   * Delete a conversation
   */
  deleteConversation: async (id) => {
    const response = await api.delete(`/assistant/conversations/${id}`);
    return response.data;
  },
};
