/**
 * Analysis Controller
 * Handles POST /api/analysis/request and GET /api/analysis/status/:jobId
 * Coordinates with Python FastAPI ML service for historical data downloads and ML preprocessing.
 * Prevents duplicate downloads/preprocessing via filesystem verification, MongoDB persistence, and active job locks.
 */

const { v4: uuidv4 } = require('uuid');
const http = require('http');
const path = require('path');
const fs = require('fs');
const AnalysisJob = require('../models/AnalysisJob');

const ML_SERVICE_HOST = process.env.ML_SERVICE_HOST || '127.0.0.1';
const ML_SERVICE_PORT = parseInt(process.env.ML_SERVICE_PORT || '8000', 10);
const VALID_INTERVALS = ['1d', '1wk', '1mo'];
const MAX_YEARS = 30;
const STALE_JOB_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

const REQUIRED_PROCESSED_FILES = [
  '{symbol}_processed.csv',
  '{symbol}_train.csv',
  '{symbol}_validation.csv',
  '{symbol}_test.csv',
  '{symbol}_inference.csv',
  '{symbol}_scaler.pkl',
  '{symbol}_metadata.json',
];

/**
 * Sanitize and validate stock symbol.
 * Allows 1-15 alphanumeric characters plus dot, dash, and underscore.
 */
function validateSymbol(symbol) {
  if (!symbol || typeof symbol !== 'string') return false;
  return /^[A-Za-z0-9.\-_]{1,15}$/.test(symbol.trim());
}

/**
 * Direct check of validated raw CSV and metadata on disk.
 * Returns metadata object if valid, null otherwise.
 */
function checkDiskDataset(symbol, interval) {
  try {
    const rawDir = path.resolve(__dirname, '..', '..', 'ml-service', 'data', 'raw', 'yfinance');
    const metaDir = path.resolve(__dirname, '..', '..', 'ml-service', 'data', 'metadata');
    const csvPath = path.join(rawDir, `${symbol}_${interval}.csv`);

    if (!fs.existsSync(csvPath) || fs.statSync(csvPath).size === 0) return null;

    for (const d of [metaDir, rawDir]) {
      const metaPath = path.join(d, `${symbol}_${interval}_metadata.json`);
      if (fs.existsSync(metaPath)) {
        const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (
          metadata.number_of_records > 0 &&
          ['VALID', 'PARTIAL_COVERAGE'].includes(metadata.validation_status)
        ) {
          return metadata;
        }
      }
    }
  } catch (e) {}
  return null;
}

/**
 * Direct check of all 7 ML preprocessing artifacts on disk.
 * Returns preprocessing metadata object if valid, null otherwise.
 */
function checkDiskProcessed(symbol) {
  try {
    const procDir = path.resolve(__dirname, '..', '..', 'ml-service', 'data', 'processed', symbol);
    if (!fs.existsSync(procDir)) return null;

    for (const pattern of REQUIRED_PROCESSED_FILES) {
      const fname = pattern.replace('{symbol}', symbol);
      const fpath = path.join(procDir, fname);
      if (!fs.existsSync(fpath) || fs.statSync(fpath).size === 0) return null;
    }

    const metaPath = path.join(procDir, `${symbol}_metadata.json`);
    const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (
      ['ready', 'completed'].includes(metadata.status) &&
      !metadata.leakage_validation?.leakage_detected
    ) {
      return metadata;
    }
  } catch (e) {}
  return null;
}

/**
 * Call FastAPI download/analysis endpoint with Promise resolution
 */
function callFastAPIDownload(jobId, symbol, years, interval) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    const body = JSON.stringify({ jobId, symbol, years, interval });
    const options = {
      hostname: ML_SERVICE_HOST,
      port: ML_SERVICE_PORT,
      path: '/api/historical/download',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          finish(json);
        } catch {
          finish(null);
        }
      });
    });

    req.on('error', (err) => {
      console.warn(`[Analysis] Notice: FastAPI ML service not reachable via HTTP (${err.message})`);
      finish(null);
    });

    req.setTimeout(5000, () => {
      req.destroy();
      finish(null);
    });

    req.write(body);
    req.end();
  });
}

/**
 * Query status from FastAPI ML service directly
 */
function fetchFastAPIStatus(jobId) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    const options = {
      hostname: ML_SERVICE_HOST,
      port: ML_SERVICE_PORT,
      path: `/api/historical/download/status/${encodeURIComponent(jobId)}`,
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          finish(json?.job || null);
        } catch {
          finish(null);
        }
      });
    });

    req.on('error', () => finish(null));
    req.setTimeout(2000, () => {
      req.destroy();
      finish(null);
    });
    req.end();
  });
}

/**
 * POST /api/analysis/request
 */
const requestAnalysis = async (req, res) => {
  try {
    const { symbol, years = 10, interval = '1d' } = req.body;

    // --- Input validation ---
    if (!validateSymbol(symbol)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid stock symbol. Use 1–15 alphanumeric characters.',
      });
    }

    const cleanSymbol = symbol.trim().toUpperCase();
    const yearsInt = parseInt(years, 10);

    if (isNaN(yearsInt) || yearsInt < 1 || yearsInt > MAX_YEARS) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid years value. Must be between 1 and ${MAX_YEARS}.`,
      });
    }

    if (!VALID_INTERVALS.includes(interval)) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid interval '${interval}'. Supported: ${VALID_INTERVALS.join(', ')}.`,
      });
    }

    const userId = req.user?._id || null;

    // --- Check 1: Are BOTH raw data AND ML processed artifacts already valid on disk? ---
    const diskMeta = checkDiskDataset(cleanSymbol, interval);
    const diskProcMeta = checkDiskProcessed(cleanSymbol);

    if (diskMeta && diskProcMeta) {
      const existingJobId = `cached-${cleanSymbol}-${interval}`;
      await AnalysisJob.findOneAndUpdate(
        { jobId: existingJobId },
        {
          $set: {
            symbol: cleanSymbol,
            years: yearsInt,
            interval,
            status: diskMeta.status || 'ready',
            stage: 'completed',
            downloadStatus: diskMeta.status || 'ready',
            preprocessingStatus: 'completed',
            message: `Historical data and ML preprocessing artifacts ready for ${cleanSymbol}.`,
            metadata: diskMeta,
            preprocessingMetadata: diskProcMeta,
            completedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      return res.status(200).json({
        success: true,
        jobId: existingJobId,
        symbol: cleanSymbol,
        status: diskMeta.status || 'ready',
        stage: 'completed',
        downloadStatus: diskMeta.status || 'ready',
        preprocessingStatus: 'completed',
        message: `Historical data and ML preprocessing artifacts ready for ${cleanSymbol}.`,
        metadata: diskMeta,
        preprocessingMetadata: diskProcMeta,
        reused: true,
      });
    }

    // --- Check 2: Active in-progress job deduplication ---
    const activeJob = await AnalysisJob.findOne({
      symbol: cleanSymbol,
      interval,
      status: { $in: ['queued', 'checking', 'downloading', 'validating', 'preprocessing'] },
      updatedAt: { $gte: new Date(Date.now() - STALE_JOB_THRESHOLD_MS) },
    }).sort({ updatedAt: -1 });

    if (activeJob) {
      return res.status(202).json({
        success: true,
        jobId: activeJob.jobId,
        symbol: cleanSymbol,
        status: activeJob.status,
        stage: activeJob.stage || activeJob.status,
        downloadStatus: activeJob.downloadStatus || 'running',
        preprocessingStatus: activeJob.preprocessingStatus || 'pending',
        message: activeJob.message || 'Analysis pipeline in progress. Reusing active job.',
        reused: true,
      });
    }

    // --- Check 3: Launch new pipeline job via FastAPI ML service ---
    const jobId = uuidv4();
    const mlResponse = await callFastAPIDownload(jobId, cleanSymbol, yearsInt, interval);

    // If FastAPI synchronously determined both datasets are ready:
    if (mlResponse && (mlResponse.status === 'ready' || mlResponse.status === 'partial') && mlResponse.reused) {
      const finalJobId = mlResponse.jobId || jobId;
      await AnalysisJob.findOneAndUpdate(
        { jobId: finalJobId },
        {
          $set: {
            symbol: cleanSymbol,
            years: yearsInt,
            interval,
            status: mlResponse.status,
            stage: 'completed',
            downloadStatus: mlResponse.download_status || mlResponse.status,
            preprocessingStatus: mlResponse.preprocessing_status || 'completed',
            message: mlResponse.message || 'Historical data and ML preprocessing ready.',
            metadata: mlResponse.metadata || diskMeta,
            preprocessingMetadata: mlResponse.preprocessing_metadata || diskProcMeta,
            requestedBy: userId,
            completedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      return res.status(200).json({
        success: true,
        jobId: finalJobId,
        symbol: cleanSymbol,
        status: mlResponse.status,
        stage: 'completed',
        downloadStatus: mlResponse.download_status || mlResponse.status,
        preprocessingStatus: mlResponse.preprocessing_status || 'completed',
        message: mlResponse.message || 'Historical data and ML preprocessing ready.',
        metadata: mlResponse.metadata || diskMeta,
        preprocessingMetadata: mlResponse.preprocessing_metadata || diskProcMeta,
        reused: true,
      });
    }

    // In-progress job started
    const finalJobId = mlResponse?.jobId || jobId;
    const finalStatus = mlResponse?.status || (diskMeta ? 'preprocessing' : 'downloading');
    const finalStage = mlResponse?.stage || finalStatus;
    const finalMsg = mlResponse?.message || (diskMeta ? 'Running ML preprocessing...' : 'Historical data download started.');

    await AnalysisJob.findOneAndUpdate(
      { jobId: finalJobId },
      {
        $set: {
          symbol: cleanSymbol,
          years: yearsInt,
          interval,
          status: finalStatus,
          stage: finalStage,
          downloadStatus: mlResponse?.download_status || (diskMeta ? 'ready' : 'running'),
          preprocessingStatus: mlResponse?.preprocessing_status || (diskMeta ? 'running' : 'waiting'),
          message: finalMsg,
          requestedBy: userId,
          metadata: mlResponse?.metadata || diskMeta,
        },
      },
      { upsert: true, new: true }
    );

    return res.status(202).json({
      success: true,
      jobId: finalJobId,
      symbol: cleanSymbol,
      status: finalStatus,
      stage: finalStage,
      downloadStatus: mlResponse?.download_status || (diskMeta ? 'ready' : 'running'),
      preprocessingStatus: mlResponse?.preprocessing_status || (diskMeta ? 'running' : 'waiting'),
      message: finalMsg,
    });
  } catch (err) {
    console.error('[Analysis] Error in requestAnalysis:', err);
    return res.status(500).json({
      status: 'error',
      message: 'Server error while processing analysis request.',
    });
  }
};

/**
 * GET /api/analysis/status/:jobId
 */
const getAnalysisStatus = async (req, res) => {
  try {
    const { jobId } = req.params;
    if (!jobId || typeof jobId !== 'string' || jobId.length > 64) {
      return res.status(400).json({ status: 'error', message: 'Invalid job ID.' });
    }

    let job = await AnalysisJob.findOne({ jobId });
    if (!job) {
      return res.status(404).json({
        status: 'error',
        message: 'No job found with the given ID.',
      });
    }

    // If job is marked in-progress in MongoDB, first check if files are already ready on disk:
    if (['queued', 'checking', 'downloading', 'validating', 'preprocessing'].includes(job.status)) {
      const diskMeta = checkDiskDataset(job.symbol, job.interval);
      const diskProcMeta = checkDiskProcessed(job.symbol);

      if (diskMeta && diskProcMeta) {
        job.status = diskMeta.status || 'ready';
        job.stage = 'completed';
        job.downloadStatus = diskMeta.status || 'ready';
        job.preprocessingStatus = 'completed';
        job.message = `Historical data & ML preprocessing complete! ${job.symbol} is ML-ready.`;
        job.metadata = diskMeta;
        job.preprocessingMetadata = diskProcMeta;
        job.completedAt = new Date();
        await job.save();
      } else {
        // Otherwise check FastAPI status directly
        const mlJob = await fetchFastAPIStatus(jobId);
        if (mlJob && mlJob.status) {
          job.status = mlJob.status;
          if (mlJob.stage) job.stage = mlJob.stage;
          if (mlJob.download_status) job.downloadStatus = mlJob.download_status;
          if (mlJob.preprocessing_status) job.preprocessingStatus = mlJob.preprocessing_status;
          job.message = mlJob.message || job.message;
          if (mlJob.metadata) job.metadata = mlJob.metadata;
          if (mlJob.preprocessing_metadata) job.preprocessingMetadata = mlJob.preprocessing_metadata;
          if (mlJob.error) job.error = mlJob.error;
          if (['ready', 'completed', 'partial', 'failed'].includes(mlJob.status)) {
            job.completedAt = new Date();
          }
          await job.save();
        }
      }
    }

    return res.json({
      status: 'success',
      job: {
        jobId: job.jobId,
        symbol: job.symbol,
        interval: job.interval,
        years: job.years,
        status: job.status,
        stage: job.stage || job.status,
        downloadStatus: job.downloadStatus,
        preprocessingStatus: job.preprocessingStatus,
        message: job.message,
        metadata: job.metadata,
        preprocessingMetadata: job.preprocessingMetadata,
        error: job.error,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      },
    });
  } catch (err) {
    console.error('[Analysis] Error fetching job status:', err);
    return res.status(500).json({ status: 'error', message: 'Server error fetching job status.' });
  }
};

/**
 * POST /api/analysis/internal/sync
 * Called by FastAPI ML service to sync job status into MongoDB.
 * Only callable from localhost (ML service). Not exposed to frontend users.
 */
const syncJobStatus = async (req, res) => {
  try {
    const ip = req.ip || req.connection?.remoteAddress || '';
    if (!ip.includes('127.0.0.1') && !ip.includes('::1') && !ip.includes('localhost')) {
      return res.status(403).json({ status: 'error', message: 'Access denied.' });
    }

    const {
      jobId,
      status,
      stage,
      downloadStatus,
      preprocessingStatus,
      message,
      metadata,
      preprocessingMetadata,
      error,
    } = req.body;

    if (!jobId || !status) {
      return res.status(400).json({ status: 'error', message: 'jobId and status are required.' });
    }

    const validStatuses = [
      'queued',
      'checking',
      'downloading',
      'validating',
      'preprocessing',
      'ready',
      'completed',
      'partial',
      'failed',
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ status: 'error', message: 'Invalid status value.' });
    }

    const updateFields = {
      status,
      message: message || '',
      updatedAt: new Date(),
    };
    if (stage) updateFields.stage = stage;
    if (downloadStatus) updateFields.downloadStatus = downloadStatus;
    if (preprocessingStatus) updateFields.preprocessingStatus = preprocessingStatus;
    if (metadata !== undefined) updateFields.metadata = metadata;
    if (preprocessingMetadata !== undefined) updateFields.preprocessingMetadata = preprocessingMetadata;
    if (error !== undefined) updateFields.error = error;
    if (['ready', 'completed', 'partial', 'failed'].includes(status)) {
      updateFields.completedAt = new Date();
    }

    const job = await AnalysisJob.findOneAndUpdate(
      { jobId },
      { $set: updateFields },
      { new: true, upsert: true }
    );

    return res.json({ status: 'success', job: { jobId: job.jobId, status: job.status } });
  } catch (err) {
    console.error('[Analysis] Error in syncJobStatus:', err);
    return res.status(500).json({ status: 'error', message: 'Server error syncing job status.' });
  }
};

module.exports = { requestAnalysis, getAnalysisStatus, syncJobStatus };
