"""
TradeX AI - Unified Download & Preprocessing Job Manager
Coordinates historical data downloading from Yahoo Finance and automatic
Part 6 feature engineering & preprocessing pipeline execution.
Persists job state to ml-service/data/jobs.json so state survives restarts.
Syncs status to MongoDB via Node.js backend API.
"""

import os
import json
import urllib.request
import urllib.error
from typing import Dict, Optional, Any, Tuple
from datetime import datetime, timezone

# Downloader import
from scripts.download_historical_data import download_and_validate, RAW_DATA_DIR, METADATA_DIR
# Preprocessing imports
from preprocessing.pipeline import run_preprocessing_pipeline
from preprocessing.config import PROCESSED_DATA_DIR

# Persistent jobs file path: ml-service/data/jobs.json
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
JOBS_FILE = os.path.join(BASE_DIR, "data", "jobs.json")

# In-memory job registry
_JOBS: Dict[str, Dict[str, Any]] = {}

# Backend Node.js service URL for MongoDB status sync
NODE_BACKEND = os.getenv("NODE_BACKEND_URL", "http://localhost:5000")

# 7 Required ML Processed Artifacts
REQUIRED_PROCESSED_FILES = [
    "{symbol}_processed.csv",
    "{symbol}_train.csv",
    "{symbol}_validation.csv",
    "{symbol}_test.csv",
    "{symbol}_inference.csv",
    "{symbol}_scaler.pkl",
    "{symbol}_metadata.json",
]


def _save_jobs_to_disk():
    """Writes the current job registry to jobs.json on disk."""
    try:
        os.makedirs(os.path.dirname(JOBS_FILE), exist_ok=True)
        with open(JOBS_FILE, "w", encoding="utf-8") as f:
            json.dump(_JOBS, f, indent=2)
    except Exception as e:
        print(f"[JobManager] Warning: failed to save jobs to disk: {e}")


def _sync_status_to_backend(
    job_id: str,
    status: str,
    stage: str,
    download_status: str,
    preprocessing_status: str,
    message: str,
    metadata: Any = None,
    preprocessing_metadata: Any = None,
    error: str = None,
):
    """
    Notify the Node.js backend to update MongoDB job status.
    Fire-and-forget: errors are caught but do not abort execution.
    """
    try:
        payload = json.dumps({
            "jobId": job_id,
            "status": status,
            "stage": stage,
            "downloadStatus": download_status,
            "preprocessingStatus": preprocessing_status,
            "message": message,
            "metadata": metadata,
            "preprocessingMetadata": preprocessing_metadata,
            "error": error,
        }).encode("utf-8")
        req = urllib.request.Request(
            f"{NODE_BACKEND}/api/analysis/internal/sync",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        urllib.request.urlopen(req, timeout=3)
    except Exception:
        pass


def check_existing_dataset(symbol: str, interval: str = "1d", years: int = 10) -> Optional[Dict[str, Any]]:
    """
    Checks if valid historical CSV and metadata already exist for the given symbol.
    Returns metadata dict if valid, None otherwise.
    """
    clean_symbol = symbol.strip().upper()
    meta_filename = f"{clean_symbol}_{interval}_metadata.json"
    csv_filename = f"{clean_symbol}_{interval}.csv"

    csv_path = os.path.join(RAW_DATA_DIR, csv_filename)
    if not os.path.exists(csv_path) or os.path.getsize(csv_path) == 0:
        return None

    for d in [METADATA_DIR, RAW_DATA_DIR]:
        meta_path = os.path.join(d, meta_filename)
        if os.path.exists(meta_path):
            try:
                with open(meta_path, "r", encoding="utf-8") as f:
                    metadata = json.load(f)
                if (
                    metadata.get("number_of_records", 0) > 0
                    and metadata.get("validation_status") in ("VALID", "PARTIAL_COVERAGE")
                ):
                    return metadata
            except Exception:
                pass
    return None


def check_processed_artifacts(symbol: str) -> Tuple[bool, Optional[Dict[str, Any]]]:
    """
    Checks if all 7 required processed artifacts exist and are valid on disk.
    Returns (is_valid, metadata_dict).
    """
    clean_symbol = symbol.strip().upper()
    proc_dir = os.path.join(PROCESSED_DATA_DIR, clean_symbol)
    if not os.path.isdir(proc_dir):
        return False, None

    for pattern in REQUIRED_PROCESSED_FILES:
        fname = pattern.format(symbol=clean_symbol)
        fpath = os.path.join(proc_dir, fname)
        if not os.path.exists(fpath) or os.path.getsize(fpath) == 0:
            return False, None

    meta_path = os.path.join(proc_dir, f"{clean_symbol}_metadata.json")
    try:
        with open(meta_path, "r", encoding="utf-8") as f:
            metadata = json.load(f)
        if metadata.get("status") not in ("ready", "completed"):
            return False, None
        if metadata.get("leakage_validation", {}).get("leakage_detected", False):
            return False, None

        # Check if raw CSV is newer than processed metadata (outdated check)
        raw_csv = os.path.join(RAW_DATA_DIR, f"{clean_symbol}_1d.csv")
        if not os.path.exists(raw_csv):
            raw_csv = os.path.join(RAW_DATA_DIR, f"{clean_symbol}_1wk.csv")
        if os.path.exists(raw_csv):
            raw_mtime = os.path.getmtime(raw_csv)
            proc_mtime = os.path.getmtime(meta_path)
            # If raw CSV is newer than processed metadata by more than 2 seconds, consider outdated
            if raw_mtime > proc_mtime + 2.0:
                return False, metadata

        return True, metadata
    except Exception:
        return False, None


def _load_jobs_from_disk():
    """Loads and recovers job registry from disk on startup."""
    global _JOBS
    if os.path.exists(JOBS_FILE):
        try:
            with open(JOBS_FILE, "r", encoding="utf-8") as f:
                saved = json.load(f)
                if isinstance(saved, dict):
                    for jid, jdata in saved.items():
                        if jdata.get("status") in ("queued", "checking", "downloading", "validating", "preprocessing"):
                            sym = jdata.get("symbol")
                            interval = jdata.get("interval", "1d")
                            existing_meta = check_existing_dataset(sym, interval)
                            is_proc_valid, proc_meta = check_processed_artifacts(sym)
                            if existing_meta and is_proc_valid:
                                jdata["status"] = "ready"
                                jdata["stage"] = "completed"
                                jdata["download_status"] = existing_meta.get("status", "ready")
                                jdata["preprocessing_status"] = "completed"
                                jdata["message"] = "Historical data and ML preprocessing ready (recovered)!"
                                jdata["metadata"] = existing_meta
                                jdata["preprocessing_metadata"] = proc_meta
                            elif existing_meta:
                                jdata["status"] = "ready"
                                jdata["stage"] = "completed"
                                jdata["download_status"] = existing_meta.get("status", "ready")
                                jdata["preprocessing_status"] = "pending"
                                jdata["message"] = "Historical data ready; preprocessing pending."
                                jdata["metadata"] = existing_meta
                            else:
                                jdata["status"] = "failed"
                                jdata["message"] = "Job interrupted by process restart. Please re-request analysis."
                    _JOBS.update(saved)
        except Exception as e:
            print(f"[JobManager] Warning: failed to load jobs from disk: {e}")


# Initialize from disk at module import time
_load_jobs_from_disk()


def get_active_job_for_symbol(symbol: str, interval: str = "1d") -> Optional[Dict[str, Any]]:
    """
    Returns any in-progress job for this symbol/interval to prevent duplicates.
    """
    clean_symbol = symbol.strip().upper()
    for job_id, job in _JOBS.items():
        if (
            job.get("symbol") == clean_symbol
            and job.get("interval") == interval
            and job.get("status") in ("queued", "checking", "downloading", "validating", "preprocessing")
        ):
            return job
    return None


def register_job(job_id: str, symbol: str, years: int = 10, interval: str = "1d") -> Dict[str, Any]:
    """
    Creates and registers a new job, persisting immediately to disk.
    """
    clean_symbol = symbol.strip().upper()
    job = {
        "jobId": job_id,
        "symbol": clean_symbol,
        "years": years,
        "interval": interval,
        "status": "queued",
        "stage": "checking",
        "download_status": "pending",
        "preprocessing_status": "pending",
        "message": "Checking existing historical data...",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "metadata": None,
        "preprocessing_metadata": None,
        "error": None,
    }
    _JOBS[job_id] = job
    _save_jobs_to_disk()
    return job
    job = {
        "jobId": job_id,
        "symbol": clean_symbol,
        "years": years,
        "interval": interval,
        "status": "queued",
        "stage": "checking",
        "download_status": "pending",
        "preprocessing_status": "pending",
        "message": "Checking existing historical data...",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "metadata": None,
        "preprocessing_metadata": None,
        "error": None,
    }
    _JOBS[job_id] = job
    _save_jobs_to_disk()
    return job


def get_job_status(job_id: str) -> Optional[Dict[str, Any]]:
    """Returns job status dict; checks in-memory registry or disk recovery."""
    if job_id not in _JOBS:
        _load_jobs_from_disk()
    return _JOBS.get(job_id)


def execute_pipeline_task(job_id: str, symbol: str, years: int, interval: str):
    """
    Background worker executed by FastAPI BackgroundTasks.
    Unified Workflow:
    1. Check raw dataset on disk.
    2. Download from Yahoo Finance if missing or invalid.
    3. Run Part 6 Feature Engineering & Preprocessing pipeline.
    4. Validate all 7 artifacts.
    5. Update status and sync to backend.
    """
    clean_symbol = symbol.strip().upper()

    if job_id not in _JOBS:
        _JOBS[job_id] = register_job(job_id, clean_symbol, years, interval)

    job = _JOBS[job_id]

    def _update(
        status: str,
        stage: str,
        download_status: str,
        preprocessing_status: str,
        message: str,
        metadata=None,
        preprocessing_metadata=None,
        error=None,
    ):
        job["status"] = status
        job["stage"] = stage
        job["download_status"] = download_status
        job["preprocessing_status"] = preprocessing_status
        job["message"] = message
        job["updated_at"] = datetime.now(timezone.utc).isoformat()
        if metadata is not None:
            job["metadata"] = metadata
        if preprocessing_metadata is not None:
            job["preprocessing_metadata"] = preprocessing_metadata
        if error is not None:
            job["error"] = error
        _save_jobs_to_disk()
        _sync_status_to_backend(
            job_id=job_id,
            status=status,
            stage=stage,
            download_status=download_status,
            preprocessing_status=preprocessing_status,
            message=message,
            metadata=job.get("metadata"),
            preprocessing_metadata=job.get("preprocessing_metadata"),
            error=error,
        )

    try:
        # Step 1: Check raw data
        _update(
            status="checking",
            stage="checking",
            download_status="checking",
            preprocessing_status="pending",
            message=f"Checking historical dataset for {clean_symbol}...",
        )

        raw_meta = check_existing_dataset(clean_symbol, interval, years)

        # Step 2: Download raw data if missing
        if not raw_meta:
            _update(
                status="downloading",
                stage="downloading",
                download_status="running",
                preprocessing_status="waiting",
                message=f"Downloading {clean_symbol} historical data from Yahoo Finance...",
            )

            success, status, msg, metadata, csv_path = download_and_validate(
                symbol=clean_symbol,
                years=years,
                interval=interval,
                auto_adjust=True,
            )

            if not success:
                _update(
                    status="failed",
                    stage="failed",
                    download_status="failed",
                    preprocessing_status="failed",
                    message=f"Download failed: {msg}",
                    error=msg,
                )
                return

            raw_meta = metadata
            download_state = "ready" if status == "ready" else "partial"
            _update(
                status="downloading",
                stage="downloading",
                download_status=download_state,
                preprocessing_status="waiting",
                message="Historical data downloaded. Preparing feature engineering pipeline...",
                metadata=raw_meta,
            )
        else:
            download_state = raw_meta.get("status", "ready")
            _update(
                status="checking",
                stage="checking",
                download_status=download_state,
                preprocessing_status="waiting",
                message="Historical data verified. Checking ML preprocessing artifacts...",
                metadata=raw_meta,
            )

        # Step 3: Check processed artifacts
        is_proc_valid, proc_meta = check_processed_artifacts(clean_symbol)
        if is_proc_valid and proc_meta:
            _update(
                status="ready",
                stage="completed",
                download_status=download_state,
                preprocessing_status="completed",
                message=f"Historical data and ML preprocessing artifacts ready for {clean_symbol}.",
                metadata=raw_meta,
                preprocessing_metadata=proc_meta,
            )
            return

        # Step 4: Run preprocessing pipeline
        _update(
            status="preprocessing",
            stage="preprocessing",
            download_status=download_state,
            preprocessing_status="running",
            message=f"Engineering 30 technical & lag features for {clean_symbol} (SMA, RSI, MACD, Scaler)...",
            metadata=raw_meta,
        )

        proc_meta = run_preprocessing_pipeline(clean_symbol, interval=interval)

        # Step 5: Mark ready & ML-ready
        _update(
            status="ready",
            stage="completed",
            download_status=download_state,
            preprocessing_status="completed",
            message=f"Historical data & ML preprocessing complete! {clean_symbol} is ML-ready.",
            metadata=raw_meta,
            preprocessing_metadata=proc_meta,
        )

    except Exception as e:
        _update(
            status="failed",
            stage="failed",
            download_status=job.get("download_status", "failed"),
            preprocessing_status="failed",
            message=f"Pipeline error for {clean_symbol}: {str(e)}",
            error=str(e),
        )


# Backward compatibility alias
execute_download_task = execute_pipeline_task
