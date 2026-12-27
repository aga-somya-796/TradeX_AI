/**
 * Analysis Request Model (MongoDB)
 * Persists historical download and ML preprocessing job state so status survives backend restarts.
 */

const mongoose = require('mongoose');

const AnalysisJobSchema = new mongoose.Schema(
  {
    jobId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    years: {
      type: Number,
      required: true,
      min: 1,
      max: 30,
      default: 10,
    },
    interval: {
      type: String,
      required: true,
      enum: ['1d', '1wk', '1mo'],
      default: '1d',
    },
    status: {
      type: String,
      enum: ['queued', 'checking', 'downloading', 'validating', 'preprocessing', 'ready', 'completed', 'partial', 'failed'],
      default: 'queued',
    },
    stage: {
      type: String,
      enum: ['checking', 'downloading', 'preprocessing', 'completed', 'failed'],
      default: 'checking',
    },
    downloadStatus: {
      type: String,
      default: 'pending',
    },
    preprocessingStatus: {
      type: String,
      default: 'pending',
    },
    message: {
      type: String,
      default: 'Queued for analysis.',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    preprocessingMetadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    error: {
      type: String,
      default: null,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Compound index to prevent duplicate active jobs
AnalysisJobSchema.index({ symbol: 1, interval: 1, status: 1 });

const AnalysisJob = mongoose.model('AnalysisJob', AnalysisJobSchema);

module.exports = AnalysisJob;
