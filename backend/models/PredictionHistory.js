/**
 * TradeX AI – PredictionHistory MongoDB Model
 * Part 7 Enhancement: Persists every XGBoost prediction for live tracking & evaluation
 */

const mongoose = require('mongoose');

const PredictionHistorySchema = new mongoose.Schema(
  {
    // User who triggered the prediction (optional – supports anonymous / system predictions)
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      default: null,
    },

    // Stock symbol
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    // Model type (XGBoost, LSTM, or Hybrid Ensemble)
    modelType: {
      type: String,
      enum: ['XGBoost', 'LSTM', 'Hybrid'],
      default: 'XGBoost',
    },

    // Prediction frequency interval
    interval: {
      type: String,
      enum: ['1d', '1wk'],
      default: '1d',
    },

    // Hybrid ensemble weights if applicable
    ensembleWeights: {
      xgboost: { type: Number, default: null },
      lstm: { type: Number, default: null },
    },

    // Descriptive model name
    modelName: {
      type: String,
      default: null,
    },

    // Reference closing price of latest historical market candle
    referenceClose: {
      type: Number,
      default: null,
    },

    // Direct close regression output
    directClose: {
      type: Number,
      default: null,
    },

    // Return-based predicted close: referenceClose * (1 + predictedReturn / 100)
    returnBasedClose: {
      type: Number,
      default: null,
    },

    modelVersion: {
      type: String,
      default: '1.0.0',
    },

    // ── Timing & Horizon ──────────────────────────────────────────────────────
    predictionGeneratedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    // The date of the last historical weekly candle used for inference
    lastHistoricalCandleDate: {
      type: String, // stored as YYYY-MM-DD string
      required: true,
    },

    // Alias: same as lastHistoricalCandleDate but explicit
    dataAsOfDate: {
      type: String,
      required: true,
    },

    // Forecast horizon identifier – always "NEXT_WEEKLY_CANDLE" for this model
    forecastHorizon: {
      type: String,
      enum: ['NEXT_TRADING_DAY', 'NEXT_WEEKLY_CANDLE', 'TWO_TRADING_DAYS', 'FIVE_TRADING_DAYS'],
      default: 'NEXT_TRADING_DAY',
    },

    // Human-readable target period: "Week of YYYY-MM-DD"
    targetPeriod: {
      type: String,
      required: true,
    },

    // ISO date string of the target candle's Monday
    targetCandleDate: {
      type: String,
      required: true,
    },

    // ── Prediction Values ─────────────────────────────────────────────────────
    predictedClose: {
      type: Number,
      required: true,
    },

    // Stored as percentage (e.g. 1.25 means +1.25%)
    predictedReturn: {
      type: Number,
      required: true,
    },

    predictedDirection: {
      type: String,
      enum: ['BULLISH', 'NEUTRAL', 'BEARISH'],
      required: true,
    },

    // ── Actuals (filled after target week closes) ─────────────────────────────
    actualClose: {
      type: Number,
      default: null,
    },

    actualReturn: {
      type: Number,
      default: null,
    },

    actualDirection: {
      type: String,
      enum: ['BULLISH', 'NEUTRAL', 'BEARISH', null],
      default: null,
    },

    isDirectionCorrect: {
      type: Boolean,
      default: null,
    },

    absoluteError: {
      type: Number,
      default: null,
    },

    percentageError: {
      type: Number,
      default: null,
    },

    // ── Status ────────────────────────────────────────────────────────────────
    predictionStatus: {
      type: String,
      enum: ['PENDING', 'EVALUATED', 'EXPIRED'],
      default: 'PENDING',
    },

    evaluatedAt: {
      type: Date,
      default: null,
    },

    // ── Snapshot of model performance at prediction time ──────────────────────
    modelPerformanceSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
    collection: 'predictionhistories',
  }
);

// ── Indexes ────────────────────────────────────────────────────────────────────
PredictionHistorySchema.index(
  { symbol: 1, predictionStatus: 1, predictionGeneratedAt: -1 },
  { name: 'idx_symbol_status_date' }
);
PredictionHistorySchema.index({ symbol: 1, modelType: 1 }, { name: 'idx_symbol_modeltype' });
PredictionHistorySchema.index({ predictionStatus: 1, targetCandleDate: 1 }, { name: 'idx_status_target' });
PredictionHistorySchema.index({ userId: 1 }, { name: 'idx_user', sparse: true });

module.exports = mongoose.model('PredictionHistory', PredictionHistorySchema);

