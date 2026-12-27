/**
 * TradeX AI – PyTorch LSTM Controller
 * Part 8: Proxies requests to FastAPI ML service for PyTorch LSTM training,
 * status tracking, predictions, evaluation reports, and device detection.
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

// GET /api/ml/lstm/device
exports.getLSTMDevice = async (req, res) => {
  try {
    const data = await callMLService('GET', '/api/ml/lstm/device');
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

// POST /api/ml/lstm/train
exports.trainLSTM = async (req, res) => {
  try {
    const { symbol, interval = '1d', sequence_length, epochs, batch_size, learning_rate } = req.body;
    if (!symbol) {
      return res.status(400).json({ status: 'error', message: 'Symbol is required.' });
    }

    const payload = {
      symbol: symbol.toUpperCase(),
      interval: interval.toLowerCase(),
      ...(sequence_length ? { sequence_length: parseInt(sequence_length, 10) } : {}),
      ...(epochs ? { epochs: parseInt(epochs, 10) } : {}),
      ...(batch_size ? { batch_size: parseInt(batch_size, 10) } : {}),
      ...(learning_rate ? { learning_rate: parseFloat(learning_rate) } : {}),
    };

    const data = await callMLService('POST', '/api/ml/lstm/train', payload);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

// GET /api/ml/lstm/status/:symbol
exports.getLSTMStatus = async (req, res) => {
  try {
    const { symbol } = req.params;
    const interval = req.query.interval || '1d';
    const data = await callMLService('GET', `/api/ml/lstm/status/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}`);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

// POST /api/ml/lstm/predict
exports.predictLSTM = async (req, res) => {
  try {
    const { symbol, interval = '1d' } = req.body;
    if (!symbol) {
      return res.status(400).json({ status: 'error', message: 'Symbol is required.' });
    }

    const payload = {
      symbol: symbol.toUpperCase(),
      interval: interval.toLowerCase(),
    };

    const data = await callMLService('POST', '/api/ml/lstm/predict', payload);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

// GET /api/ml/lstm/report/:symbol
exports.getLSTMReport = async (req, res) => {
  try {
    const { symbol } = req.params;
    const interval = req.query.interval || '1d';
    const data = await callMLService('GET', `/api/ml/lstm/report/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}`);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

// GET /api/ml/lstm/models
exports.getLSTMModels = async (req, res) => {
  try {
    const data = await callMLService('GET', '/api/ml/lstm/models');
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json(err.data || { status: 'error', message: err.message });
  }
};

