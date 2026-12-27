/**
 * TradeX AI – Hybrid Ensemble & Model Comparison Controller
 * Part 8: Proxies requests to FastAPI ML service for side-by-side model
 * comparison and validation-weighted hybrid predictions.
 */

const http = require('http');

const ML_SERVICE_HOST = process.env.ML_SERVICE_HOST || '127.0.0.1';
const ML_SERVICE_PORT = parseInt(process.env.ML_SERVICE_PORT || '8000', 10);

function callMLService(method, apiPath, body = null, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const options = {
      hostname: ML_SERVICE_HOST,
      port: ML_SERVICE_PORT,
      path: apiPath,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
      },
      timeout: timeoutMs,
    };

    const req = http.request(options, (res) => {
      let rawData = '';
      res.on('data', (chunk) => { rawData += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(rawData);
          if (res.statusCode >= 400) {
            reject({ statusCode: res.statusCode, data: json });
          } else {
            resolve(json);
          }
        } catch (e) {
          reject({ statusCode: res.statusCode || 500, message: 'Invalid JSON response from ML service' });
        }
      });
    });

    req.on('error', (err) => {
      reject({ statusCode: 502, message: `ML service connection error: ${err.message}` });
    });

    req.on('timeout', () => {
      req.destroy();
      reject({ statusCode: 504, message: 'ML service request timed out' });
    });

    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

// GET /api/ml/models/compare/:symbol
exports.getModelComparison = async (req, res) => {
  try {
    const { symbol } = req.params;
    const interval = req.query.interval || '1d';
    const data = await callMLService('GET', `/api/ml/models/compare/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}`);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

// POST /api/ml/ensemble/predict
exports.predictHybrid = async (req, res) => {
  try {
    const { symbol, interval = '1d' } = req.body;
    if (!symbol) {
      return res.status(400).json({ status: 'error', message: 'Symbol is required.' });
    }

    const payload = {
      symbol: symbol.toUpperCase(),
      interval: interval.toLowerCase(),
    };

    const data = await callMLService('POST', '/api/ml/ensemble/predict', payload);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

// GET /api/ml/ensemble/report/:symbol
exports.getEnsembleReport = async (req, res) => {
  try {
    const { symbol } = req.params;
    const interval = req.query.interval || '1d';
    const data = await callMLService('GET', `/api/ml/ensemble/report/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}`);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

