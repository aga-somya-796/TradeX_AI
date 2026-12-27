/**
 * TradeX AI – Prediction Controller
 * Part 7 Enhancement: Record, retrieve, evaluate, and aggregate prediction history
 */

const PredictionHistory = require('../models/PredictionHistory');
const http = require('http');
const https = require('https');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';
const BULLISH_THRESHOLD =  0.005;   // +0.5%
const BEARISH_THRESHOLD = -0.005;   // -0.5%

/**
 * Simple GET helper using Node built-in http/https (no axios dependency).
 */
function httpGet(url, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(new Error('Failed to parse ML service response'));
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('ML service request timed out')); });
  });
}


function classifyDirection(returnDecimal) {
  if (returnDecimal > BULLISH_THRESHOLD)  return 'BULLISH';
  if (returnDecimal < BEARISH_THRESHOLD)  return 'BEARISH';
  return 'NEUTRAL';
}

// ─── POST /api/ml/predictions/record ─────────────────────────────────────────
/**
 * Record a new prediction returned from the ML service.
 * Body: { symbol, prediction: <xgboost predict response> }
 */
exports.recordPrediction = async (req, res) => {
  try {
    const { symbol, prediction } = req.body;

    if (!symbol || !prediction) {
      return res.status(400).json({ status: 'error', message: 'symbol and prediction are required.' });
    }

    // Determine modelType: check payload or prediction object
    let modelType = req.body.modelType || 'XGBoost';
    if (prediction.ensemble_mode === 'HYBRID_ENSEMBLE') {
      modelType = 'Hybrid';
    } else if (prediction.model_architecture?.includes('LSTM') || prediction.model_type?.includes('LSTM')) {
      modelType = 'LSTM';
    }

    const intervalVal = prediction.interval || req.body.interval || '1d';
    const refCloseVal = prediction.latest_actual_close || prediction.reference_close || null;
    const directCloseVal = prediction.direct_close_prediction != null ? prediction.direct_close_prediction : prediction.predicted_close;
    const returnBasedCloseVal = prediction.return_based_close_prediction != null ? prediction.return_based_close_prediction : prediction.predicted_close;
    const modelNameVal = prediction.model_name || prediction.model_used || modelType;

    // Prevent duplicate records for the same symbol, model, interval, and target date
    const existing = await PredictionHistory.findOne({
      userId: req.user?._id || null,
      symbol: symbol.toUpperCase(),
      modelType,
      interval: intervalVal,
      targetCandleDate: prediction.target_candle_date,
    });

    if (existing) {
      existing.predictionGeneratedAt = new Date(prediction.analysis_generated_at || Date.now());
      existing.predictedClose = prediction.predicted_close;
      existing.predictedReturn = prediction.predicted_return_pct;
      existing.predictedDirection = prediction.predicted_direction;
      existing.referenceClose = refCloseVal;
      existing.directClose = directCloseVal;
      existing.returnBasedClose = returnBasedCloseVal;
      existing.modelName = modelNameVal;
      existing.ensembleWeights = prediction.weights ? { xgboost: prediction.weights.xgboost, lstm: prediction.weights.lstm } : null;
      existing.modelPerformanceSummary = prediction.performance_summary || null;
      await existing.save();
      return res.status(200).json({
        status: 'success',
        message: 'Prediction record updated.',
        predictionId: existing._id,
        reused: true,
      });
    }

    const doc = new PredictionHistory({
      userId:                   req.user?._id || null,
      symbol:                   symbol.toUpperCase(),
      modelType:                modelType,
      modelName:                modelNameVal,
      modelVersion:             prediction.model_version || '1.0.0',
      interval:                 intervalVal,
      ensembleWeights:          prediction.weights ? { xgboost: prediction.weights.xgboost, lstm: prediction.weights.lstm } : null,
      predictionGeneratedAt:    new Date(prediction.analysis_generated_at || Date.now()),
      lastHistoricalCandleDate: prediction.last_historical_candle_date,
      dataAsOfDate:             prediction.data_as_of_date,
      referenceClose:           refCloseVal,
      directClose:              directCloseVal,
      returnBasedClose:         returnBasedCloseVal,
      forecastHorizon:          prediction.forecast_horizon || 'NEXT_TRADING_DAY',
      targetPeriod:             prediction.target_period,
      targetCandleDate:         prediction.target_candle_date,
      predictedClose:           prediction.predicted_close,
      predictedReturn:          prediction.predicted_return_pct,
      predictedDirection:       prediction.predicted_direction,
      predictionStatus:         'PENDING',
      modelPerformanceSummary:  prediction.performance_summary || null,
    });

    await doc.save();

    return res.status(201).json({
      status:  'success',
      message: 'Prediction recorded.',
      predictionId: doc._id,
    });
  } catch (err) {
    console.error('[PredictionController] recordPrediction error:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// ─── GET /api/ml/predictions/history/:symbol ─────────────────────────────────
/**
 * Fetch paginated prediction history for a symbol.
 * Query: ?status=PENDING|EVALUATED|EXPIRED&modelType=XGBoost&page=1&limit=20
 */
exports.getPredictionHistory = async (req, res) => {
  try {
    const { symbol } = req.params;
    const {
      status,
      modelType,
      page  = 1,
      limit = 20,
    } = req.query;

    const filter = { symbol: symbol.toUpperCase() };
    if (status)    filter.predictionStatus = status;
    if (modelType) filter.modelType        = modelType;

    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const total = await PredictionHistory.countDocuments(filter);
    const docs  = await PredictionHistory.find(filter)
      .sort({ predictionGeneratedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    return res.json({
      status: 'success',
      symbol: symbol.toUpperCase(),
      pagination: {
        page:       parseInt(page),
        limit:      parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
      },
      predictions: docs,
    });
  } catch (err) {
    console.error('[PredictionController] getPredictionHistory error:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// ─── GET /api/ml/predictions/performance/:symbol ──────────────────────────────
/**
 * Real-world evaluated prediction performance summary for a symbol.
 * Only EVALUATED predictions are included in accuracy calculations.
 * Query: ?modelType=XGBoost&forecastHorizon=NEXT_WEEKLY_CANDLE
 */
exports.getPredictionPerformance = async (req, res) => {
  try {
    const { symbol } = req.params;
    const { modelType, forecastHorizon } = req.query;

    const baseFilter = { symbol: symbol.toUpperCase() };
    if (modelType)       baseFilter.modelType       = modelType;
    if (forecastHorizon) baseFilter.forecastHorizon = forecastHorizon;

    const totalGenerated = await PredictionHistory.countDocuments(baseFilter);
    const totalPending   = await PredictionHistory.countDocuments({ ...baseFilter, predictionStatus: 'PENDING' });
    const totalEvaluated = await PredictionHistory.countDocuments({ ...baseFilter, predictionStatus: 'EVALUATED' });
    const totalExpired   = await PredictionHistory.countDocuments({ ...baseFilter, predictionStatus: 'EXPIRED' });

    // Only compute accuracy on EVALUATED predictions
    const evaluated = await PredictionHistory.find({ ...baseFilter, predictionStatus: 'EVALUATED' }).lean();

    if (evaluated.length === 0) {
      return res.json({
        status:          'success',
        symbol:          symbol.toUpperCase(),
        totalGenerated,
        totalPending,
        totalEvaluated:  0,
        totalExpired,
        message:         'No evaluated predictions available yet. Predictions are marked EVALUATED once the target candle closes.',
        performance:     null,
      });
    }

    // Aggregate metrics over evaluated predictions
    const directionalCorrect = evaluated.filter((p) => p.isDirectionCorrect === true).length;
    const directionalHitRate = (directionalCorrect / evaluated.length) * 100;

    const absErrors  = evaluated.filter((p) => p.absoluteError  != null).map((p) => p.absoluteError);
    const pctErrors  = evaluated.filter((p) => p.percentageError != null).map((p) => p.percentageError);

    const avgMAE  = absErrors.length  ? absErrors.reduce((a, b) => a + b, 0) / absErrors.length  : null;
    const avgMAPE = pctErrors.length  ? pctErrors.reduce((a, b) => a + b, 0) / pctErrors.length  : null;

    // Confusion matrix for BULLISH / NEUTRAL / BEARISH
    const classes = ['BULLISH', 'NEUTRAL', 'BEARISH'];
    const cm = {};
    for (const actual of classes) {
      cm[actual] = {};
      for (const pred of classes) cm[actual][pred] = 0;
    }
    for (const p of evaluated) {
      if (p.actualDirection && p.predictedDirection) {
        cm[p.actualDirection][p.predictedDirection]++;
      }
    }

    // Overall accuracy / precision / recall / F1 (directional)
    let tp = 0, correct = 0;
    for (const p of evaluated) {
      if (p.actualDirection === p.predictedDirection) correct++;
    }
    const accuracy = correct / evaluated.length;

    // Per-class metrics from confusion matrix
    const perClass = {};
    for (const cls of classes) {
      const truePos  = cm[cls][cls];
      const falsePos = classes.filter((c) => c !== cls).reduce((s, c) => s + cm[c][cls], 0);
      const falseNeg = classes.filter((c) => c !== cls).reduce((s, c) => s + cm[cls][c], 0);
      const precision = truePos + falsePos > 0 ? truePos / (truePos + falsePos) : 0;
      const recall    = truePos + falseNeg > 0 ? truePos / (truePos + falseNeg) : 0;
      const f1        = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
      perClass[cls]   = {
        precision: Math.round(precision * 10000) / 10000,
        recall:    Math.round(recall    * 10000) / 10000,
        f1_score:  Math.round(f1        * 10000) / 10000,
        support:   evaluated.filter((p) => p.actualDirection === cls).length,
      };
    }

    const macroF1 = classes.reduce((s, c) => s + perClass[c].f1_score, 0) / classes.length;

    return res.json({
      status:   'success',
      symbol:   symbol.toUpperCase(),
      modelType:       modelType || 'XGBoost',
      forecastHorizon: forecastHorizon || 'NEXT_WEEKLY_CANDLE',
      totalGenerated,
      totalPending,
      totalEvaluated,
      totalExpired,
      performance: {
        directionalHitRate_pct: Math.round(directionalHitRate * 100) / 100,
        accuracy:               Math.round(accuracy * 10000) / 10000,
        macro_f1:               Math.round(macroF1  * 10000) / 10000,
        average_mae:            avgMAE  != null ? Math.round(avgMAE  * 10000) / 10000 : null,
        average_mape_pct:       avgMAPE != null ? Math.round(avgMAPE * 10000) / 10000 : null,
        per_class:              perClass,
        confusion_matrix: {
          labels:      classes,
          matrix:      classes.map((a) => classes.map((p) => cm[a][p])),
          description: 'Rows = Actual direction, Columns = Predicted direction',
        },
        note: 'Live-prediction performance computed only from EVALUATED predictions. Distinct from historical train/val/test metrics.',
      },
    });
  } catch (err) {
    console.error('[PredictionController] getPredictionPerformance error:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// ─── GET /api/ml/predictions/:predictionId ────────────────────────────────────
exports.getPredictionById = async (req, res) => {
  try {
    const doc = await PredictionHistory.findById(req.params.predictionId).lean();
    if (!doc) {
      return res.status(404).json({ status: 'error', message: 'Prediction not found.' });
    }
    return res.json({ status: 'success', prediction: doc });
  } catch (err) {
    console.error('[PredictionController] getPredictionById error:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// ─── POST /api/ml/predictions/evaluate-pending ────────────────────────────────
/**
 * Evaluates PENDING predictions for which the target candle date has passed.
 * Looks up actual close from the ML service historical data.
 * Never invents results – only evaluates if actual data is available.
 */
exports.evaluatePendingPredictions = async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);

    // Find pending predictions whose target date is in the past
    const pending = await PredictionHistory.find({
      predictionStatus: 'PENDING',
      targetCandleDate: { $lt: today },
    }).lean();

    if (pending.length === 0) {
      return res.json({
        status:  'success',
        message: 'No pending predictions with elapsed target dates.',
        evaluated: 0,
      });
    }

    const results = { evaluated: 0, failed: 0, details: [] };

    for (const pred of pending) {
      try {
        // Attempt to fetch actual close from ML service historical data
        const resp = await httpGet(
          `${ML_SERVICE_URL}/api/historical/${pred.symbol}?interval=1d`,
        );

        const records = resp?.data || [];
        // Find the candle matching the target date (or nearest after)
        const targetRecord = records.find((r) => r.Date === pred.targetCandleDate)
          || records.find((r) => r.Date >= pred.targetCandleDate);

        if (!targetRecord || targetRecord.Close == null) {
          // Actual data not available yet – skip without marking EXPIRED
          results.details.push({
            predictionId: pred._id,
            symbol: pred.symbol,
            targetCandleDate: pred.targetCandleDate,
            result: 'actual_data_not_available',
          });
          continue;
        }

        const actualClose  = parseFloat(targetRecord.Close);
        const asOfClose    = parseFloat(pred.predictedClose / (1 + pred.predictedReturn / 100));
        // Actual return relative to the last known candle close
        // Use data from historical record for the last candle before target
        const lastRecord = records.filter((r) => r.Date <= pred.dataAsOfDate).slice(-1)[0];
        const baseClose  = lastRecord ? parseFloat(lastRecord.Close) : actualClose;

        const actualReturnDecimal = baseClose > 0 ? (actualClose - baseClose) / baseClose : 0;
        const actualDirection     = classifyDirection(actualReturnDecimal);

        const absoluteError  = Math.abs(pred.predictedClose - actualClose);
        const percentageError = actualClose > 0 ? (absoluteError / actualClose) * 100 : null;
        const isDirectionCorrect = actualDirection === pred.predictedDirection;

        await PredictionHistory.findByIdAndUpdate(pred._id, {
          actualClose:       actualClose,
          actualReturn:      Math.round(actualReturnDecimal * 10000) / 10000,
          actualDirection:   actualDirection,
          isDirectionCorrect,
          absoluteError:     Math.round(absoluteError  * 10000) / 10000,
          percentageError:   percentageError != null ? Math.round(percentageError * 10000) / 10000 : null,
          predictionStatus:  'EVALUATED',
          evaluatedAt:       new Date(),
        });

        results.evaluated++;
        results.details.push({
          predictionId:      pred._id,
          symbol:            pred.symbol,
          targetCandleDate:  pred.targetCandleDate,
          result:            'evaluated',
          predictedClose:    pred.predictedClose,
          actualClose,
          absoluteError:     Math.round(absoluteError * 100) / 100,
          isDirectionCorrect,
        });
      } catch (innerErr) {
        results.failed++;
        results.details.push({
          predictionId: pred._id,
          symbol:       pred.symbol,
          result:       'error',
          error:        innerErr.message,
        });
      }
    }

    return res.json({
      status:    'success',
      evaluated: results.evaluated,
      failed:    results.failed,
      details:   results.details,
    });
  } catch (err) {
    console.error('[PredictionController] evaluatePendingPredictions error:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
};
