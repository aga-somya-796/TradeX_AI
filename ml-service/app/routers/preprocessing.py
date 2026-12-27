"""
TradeX AI - ML Preprocessing FastAPI Router
Part 6: Endpoints for triggering and checking preprocessing pipeline
Includes automatic historical downloading if raw data is missing.
"""

import os
import json
import logging
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel, field_validator
import re
from app.services.job_manager import check_existing_dataset, check_processed_artifacts, execute_pipeline_task
import uuid

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory job tracking for preprocessing status
_preprocessing_jobs: dict[str, dict] = {}

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROCESSED_DATA_DIR = os.path.join(BASE_DIR, "data", "processed")


class PreprocessingRequest(BaseModel):
    symbol: str

    @field_validator("symbol")
    @classmethod
    def validate_symbol(cls, v: str) -> str:
        v = v.strip().upper()
        if not re.match(r"^[A-Z0-9.\-_]{1,15}$", v):
            raise ValueError("Invalid stock symbol format.")
        return v


def _run_unified_task(symbol: str, job_id: str):
    """Background task wrapper for automatic download + preprocessing pipeline."""
    try:
        _preprocessing_jobs[symbol] = {
            "status": "running",
            "symbol": symbol,
            "jobId": job_id,
        }
        execute_pipeline_task(job_id=job_id, symbol=symbol, years=10, interval="1d")
        is_valid, proc_meta = check_processed_artifacts(symbol)
        if is_valid and proc_meta:
            _preprocessing_jobs[symbol] = {
                "status": "completed",
                "symbol": symbol,
                "jobId": job_id,
                "metadata": proc_meta,
            }
        else:
            _preprocessing_jobs[symbol] = {
                "status": "failed",
                "symbol": symbol,
                "jobId": job_id,
                "error": "Pipeline finished but required artifacts could not be validated.",
            }
    except Exception as e:
        _preprocessing_jobs[symbol] = {
            "status": "failed",
            "symbol": symbol,
            "jobId": job_id,
            "error": str(e),
        }
        logger.error(f"[preprocessing] Pipeline failed for {symbol}: {e}")


@router.post("/run")
async def run_preprocessing(
    request: PreprocessingRequest,
    background_tasks: BackgroundTasks,
):
    """
    POST /api/ml/preprocessing/run
    Trigger the automatic download + preprocessing pipeline for a stock symbol.
    """
    symbol = request.symbol

    # Check if already running
    existing_job = _preprocessing_jobs.get(symbol)
    if existing_job and existing_job.get("status") == "running":
        return {
            "status": "success",
            "message": f"Pipeline already running for {symbol}.",
            "job_status": "running",
            "symbol": symbol,
        }

    # Check if already completed and all 7 artifacts are valid on disk
    is_valid, proc_meta = check_processed_artifacts(symbol)
    raw_meta = check_existing_dataset(symbol)
    if is_valid and proc_meta and raw_meta:
        return {
            "status": "success",
            "message": f"Preprocessed data already available for {symbol}. Reusing existing artifacts.",
            "job_status": "completed",
            "symbol": symbol,
            "metadata": proc_meta,
            "reused": True,
        }

    # Enqueue background task
    job_id = str(uuid.uuid4())
    _preprocessing_jobs[symbol] = {"status": "queued", "symbol": symbol, "jobId": job_id}
    background_tasks.add_task(_run_unified_task, symbol, job_id)

    return {
        "status": "success",
        "message": f"Automated data & preprocessing pipeline started for {symbol}.",
        "job_status": "queued",
        "jobId": job_id,
        "symbol": symbol,
    }


@router.get("/symbols")
async def list_preprocessed_symbols():
    """
    GET /api/ml/preprocessing/symbols
    Returns list of all stock symbols that have valid preprocessed datasets on disk.
    """
    symbols = []
    if os.path.isdir(PROCESSED_DATA_DIR):
        for name in sorted(os.listdir(PROCESSED_DATA_DIR)):
            dir_path = os.path.join(PROCESSED_DATA_DIR, name)
            if os.path.isdir(dir_path):
                is_valid, meta = check_processed_artifacts(name)
                if is_valid and meta:
                    symbols.append({
                        "symbol": name,
                        "status": meta.get("status", "completed"),
                        "total_rows": meta.get("total_rows"),
                        "train_rows": meta.get("train_rows"),
                        "n_features": meta.get("n_features"),
                    })
    return {"success": True, "count": len(symbols), "symbols": symbols}


@router.get("/status/{symbol}")
async def get_preprocessing_status(symbol: str):
    """
    GET /api/ml/preprocessing/status/{symbol}
    Get the current status of a preprocessing job.
    """
    symbol = symbol.upper()
    job = _preprocessing_jobs.get(symbol)
    is_valid, proc_meta = check_processed_artifacts(symbol)

    if job:
        return {
            "status": "success",
            "symbol": symbol,
            "job_status": job.get("status"),
            "stage": job.get("stage", job.get("status")),
            "metadata": job.get("metadata") or proc_meta,
            "error": job.get("error"),
        }
    elif is_valid and proc_meta:
        return {
            "status": "success",
            "symbol": symbol,
            "job_status": "completed",
            "stage": "completed",
            "metadata": proc_meta,
            "error": None,
        }
    else:
        return {
            "status": "success",
            "symbol": symbol,
            "job_status": "not_started",
            "stage": "not_started",
            "metadata": None,
            "error": None,
        }


@router.get("/report/{symbol}")
async def get_preprocessing_report(symbol: str):
    """
    GET /api/ml/preprocessing/report/{symbol}
    Get the detailed quality report and preprocessing metadata.
    """
    symbol = symbol.upper()
    is_valid, proc_meta = check_processed_artifacts(symbol)

    if not is_valid or not proc_meta:
        raise HTTPException(
            status_code=404,
            detail=f"No preprocessing report found for {symbol}. Run preprocessing first.",
        )

    return {
        "status": "success",
        "symbol": symbol,
        "report": proc_meta,
    }
