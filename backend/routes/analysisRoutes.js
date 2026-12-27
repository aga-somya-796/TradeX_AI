/**
 * Analysis Routes
 * POST /api/analysis/request  – Start or reuse a historical data download job
 * GET  /api/analysis/status/:jobId – Poll job status
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { requestAnalysis, getAnalysisStatus, syncJobStatus } = require('../controllers/analysisController');

// Require authentication to prevent anonymous bulk download requests
router.post('/request', protect, requestAnalysis);
router.get('/status/:jobId', protect, getAnalysisStatus);

// Internal-only endpoint for FastAPI ML service status sync (localhost only)
router.post('/internal/sync', syncJobStatus);

module.exports = router;
