"""
FastAPI Router: Historical Data Download & Preprocessing Integration
POST /api/historical/download       — Trigger automatic download + preprocessing pipeline
GET  /api/historical/download/status/{jobId}  — Poll multi-stage job status
"""

import os
import uuid
from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel, field_validator
from app.services.job_manager import (
    check_existing_dataset,
    check_processed_artifacts,
    get_active_job_for_symbol,
    register_job,
    get_job_status,
    execute_pipeline_task,
)

router = APIRouter()

VALID_INTERVALS = {"1d", "1wk", "1mo"}
MAX_YEARS = 30


class DownloadRequest(BaseModel):
    symbol: str
    years: int = 10
    interval: str = "1d"
    jobId: str = ""

    @field_validator("symbol")
    @classmethod
    def validate_symbol(cls, v):
        import re
        v = v.strip().upper()
        if not re.match(r"^[A-Z0-9.\-_]{1,15}$", v):
            raise ValueError("Invalid stock symbol.")
        return v

    @field_validator("years")
    @classmethod
    def validate_years(cls, v):
        if not (1 <= v <= MAX_YEARS):
            raise ValueError(f"years must be between 1 and {MAX_YEARS}.")
        return v

    @field_validator("interval")
    @classmethod
    def validate_interval(cls, v):
        if v not in VALID_INTERVALS:
            raise ValueError(f"interval must be one of {VALID_INTERVALS}.")
        return v


@router.post("/download")
async def trigger_download(request: DownloadRequest, background_tasks: BackgroundTasks):
    """
    Starts an automatic background historical download + preprocessing pipeline.
    - If both raw data and processed artifacts are ready & valid: reuses immediately.
    - If raw data exists but processed is missing/outdated: triggers preprocessing directly.
    - If raw data is missing: downloads from Yahoo Finance, then triggers preprocessing.
    - Prevents duplicate jobs for the same symbol/interval.
    """
    symbol = request.symbol
    interval = request.interval
    years = request.years
    job_id = request.jobId if request.jobId else str(uuid.uuid4())

    # 1. Check if both raw dataset and processed artifacts exist & are valid
    raw_meta = check_existing_dataset(symbol, interval, years)
    is_proc_valid, proc_meta = check_processed_artifacts(symbol)

    if raw_meta and is_proc_valid and proc_meta:
        return {
            "success": True,
            "jobId": job_id,
            "symbol": symbol,
            "status": raw_meta.get("status", "ready"),
            "stage": "completed",
            "download_status": raw_meta.get("status", "ready"),
            "preprocessing_status": "completed",
            "message": f"Historical data and ML preprocessing artifacts ready for {symbol}.",
            "source": "Yahoo Finance",
            "metadata": raw_meta,
            "preprocessing_metadata": proc_meta,
            "reused": True,
        }

    # 2. Check for already-running job (deduplication)
    active = get_active_job_for_symbol(symbol, interval)
    if active:
        return {
            "success": True,
            "jobId": active["jobId"],
            "symbol": symbol,
            "status": active["status"],
            "stage": active.get("stage", active["status"]),
            "download_status": active.get("download_status", "running"),
            "preprocessing_status": active.get("preprocessing_status", "pending"),
            "message": active.get("message", "Pipeline already in progress. Reusing active job."),
            "reused": True,
        }

    # 3. Register new job
    job = register_job(job_id, symbol, years, interval)

    # 4. Execute pipeline in background (non-blocking)
    background_tasks.add_task(execute_pipeline_task, job_id, symbol, years, interval)

    # Determine initial stage
    initial_status = "preprocessing" if raw_meta else "downloading"
    initial_msg = (
        f"Raw data verified. Running feature engineering & preprocessing for {symbol}..."
        if raw_meta
        else f"Downloading {symbol} historical data from Yahoo Finance..."
    )

    return {
        "success": True,
        "jobId": job_id,
        "symbol": symbol,
        "status": initial_status,
        "stage": initial_status,
        "download_status": "ready" if raw_meta else "running",
        "preprocessing_status": "running" if raw_meta else "waiting",
        "message": initial_msg,
    }


@router.get("/download/status/{job_id}")
async def get_download_status(job_id: str):
    """
    Returns current multi-stage status of an analysis job.
    Frontend polls this endpoint while job is active.
    """
    if not job_id or len(job_id) > 64:
        raise HTTPException(status_code=400, detail="Invalid job ID.")

    job = get_job_status(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="No job found with the given ID.")

    return {
        "success": True,
        "job": job,
    }
