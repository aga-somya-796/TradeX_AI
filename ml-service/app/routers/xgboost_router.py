"""
FastAPI Router: XGBoost Model Training, Evaluation & Prediction
Part 7: GPU-Accelerated XGBoost Endpoints
"""

import os
import re
import json
import logging
from typing import Dict, Any, Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel, field_validator

from xgboost_module.device_manager import get_device_info
from xgboost_module.pipeline import train_xgboost_pipeline
from xgboost_module.predict import generate_prediction_for_symbol
from xgboost_module.model_manager import (
    check_models_exist,
    load_models_for_symbol,
    list_trained_models,
    get_model_directory,
)
from xgboost_module.feature_selector import extract_feature_importance

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory tracking of active and recent training jobs
_TRAINING_JOBS: Dict[str, Dict[str, Any]] = {}


class SymbolRequest(BaseModel):
    symbol: str

    @field_validator("symbol")
    @classmethod
    def validate_symbol(cls, v: str) -> str:
        v = v.strip().upper()
        if not re.match(r"^[A-Z0-9.\-_]{1,15}$", v):
            raise ValueError("Invalid stock symbol format.")
        return v


def _run_training_background_task(symbol: str):
    """Executes the pipeline with granular progress tracking."""
    job = _TRAINING_JOBS[symbol]
    try:
        job["status"] = "loading_data"
        job["message"] = f"Validating and loading Part 6 processed datasets for {symbol}..."

        # Small step updates during pipeline
        job["status"] = "training_close_model"
        job["message"] = f"Training Model 1 (Next_Period_Close) on GPU/CPU for {symbol}..."

        # Execute master pipeline
        res = train_xgboost_pipeline(symbol)

        job["status"] = "evaluating"
        job["message"] = f"Evaluating validation & test out-of-sample metrics for {symbol}..."

        job["status"] = "saving"
        job["message"] = f"Saving native JSON models and metadata for {symbol}..."

        job["status"] = "completed"
        job["message"] = f"XGBoost models trained and evaluated successfully on {res['device'].upper()}."
        job["device"] = res["device"]
        job["gpu_name"] = res["gpu_details"]
        job["metadata"] = res["metadata"]
        job["evaluation_report"] = res["evaluation_report"]

        logger.info(f"[XGBoostRouter] Training job completed for {symbol}.")
    except Exception as e:
        job["status"] = "failed"
        job["message"] = f"Training failed: {str(e)}"
        job["error"] = str(e)
        logger.error(f"[XGBoostRouter] Training failed for {symbol}: {e}")


@router.get("/device")
async def get_device_status():
    """
    GET /api/ml/xgboost/device
    Returns GPU availability, CUDA compatibility, XGBoost version, and selected device.
    """
    info = get_device_info()
    return {
        "status": "success",
        "device_info": info,
    }


@router.post("/train")
async def train_model(request: SymbolRequest, background_tasks: BackgroundTasks):
    """
    POST /api/ml/xgboost/train
    Trains close and return regression models using Part 6 processed datasets.
    Prevents duplicate active training jobs for the same symbol.
    """
    symbol = request.symbol

    # Deduplication check
    existing = _TRAINING_JOBS.get(symbol)
    if existing and existing.get("status") in (
        "queued",
        "loading_data",
        "training_close_model",
        "training_return_model",
        "evaluating",
        "saving",
    ):
        return {
            "status": "success",
            "message": f"Training already in progress for {symbol}. Reusing active job.",
            "job_status": existing["status"],
            "symbol": symbol,
            "reused": True,
        }

    # Initialize job tracking
    _TRAINING_JOBS[symbol] = {
        "symbol": symbol,
        "status": "queued",
        "message": f"Queued XGBoost training for {symbol}...",
        "device": None,
        "error": None,
    }

    # Enqueue background task
    background_tasks.add_task(_run_training_background_task, symbol)

    return {
        "status": "success",
        "message": f"XGBoost training job started for {symbol}.",
        "job_status": "queued",
        "symbol": symbol,
    }


@router.get("/status/{symbol}")
async def get_training_status(symbol: str):
    """
    GET /api/ml/xgboost/status/{symbol}
    Returns detailed training status:
    - queued, loading_data, training_close_model, training_return_model,
      evaluating, saving, completed, failed
    """
    symbol = symbol.upper()
    job = _TRAINING_JOBS.get(symbol)

    if job:
        return {
            "status": "success",
            "symbol": symbol,
            "job_status": job.get("status"),
            "message": job.get("message"),
            "device": job.get("device"),
            "gpu_name": job.get("gpu_name"),
            "error": job.get("error"),
        }

    # If not in memory, check if models exist on disk
    if check_models_exist(symbol):
        bundle = load_models_for_symbol(symbol)
        meta = bundle["metadata"]
        return {
            "status": "success",
            "symbol": symbol,
            "job_status": "completed",
            "message": f"Trained XGBoost models available on disk (trained on {meta.get('actual_training_device', 'cpu').upper()}).",
            "device": meta.get("actual_training_device", "cpu"),
            "gpu_name": meta.get("gpu_details"),
            "error": None,
        }

    return {
        "status": "success",
        "symbol": symbol,
        "job_status": "not_trained",
        "message": f"No trained XGBoost models found for {symbol}. Training is required.",
        "device": None,
        "error": None,
    }


@router.post("/predict")
async def predict_stock(request: SymbolRequest):
    """
    POST /api/ml/xgboost/predict
    Generates next-period price, percentage return, and market direction predictions.
    """
    symbol = request.symbol
    try:
        prediction = generate_prediction_for_symbol(symbol)
        return prediction
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error for {symbol}: {str(e)}")


@router.get("/report/{symbol}")
async def get_evaluation_report(symbol: str):
    """
    GET /api/ml/xgboost/report/{symbol}
    Returns full evaluation report with MAE, MSE, RMSE, R², and Directional Accuracy.
    """
    symbol = symbol.upper()
    if not check_models_exist(symbol):
        raise HTTPException(
            status_code=404,
            detail=f"No trained XGBoost models found for {symbol}. Run training first.",
        )

    bundle = load_models_for_symbol(symbol)
    return {
        "status": "success",
        "symbol": symbol,
        "report": bundle["evaluation_report"],
        "metadata": bundle["metadata"],
    }


@router.get("/metrics/{symbol}")
async def get_full_metrics(symbol: str):
    """
    GET /api/ml/xgboost/metrics/{symbol}
    Returns the full evaluation report with:
    - Train / Validation / Test regression metrics (MAE, MSE, RMSE, R²)
    - Train / Validation / Test classification metrics (Accuracy, Precision, Recall, F1)
    - 3x3 Confusion Matrix for BULLISH / NEUTRAL / BEARISH on all splits
    - Model training metadata (timestamps, device, sample counts, feature list)
    """
    symbol = symbol.upper()
    if not check_models_exist(symbol):
        raise HTTPException(
            status_code=404,
            detail=f"No trained XGBoost models found for {symbol}. Run training first.",
        )

    bundle = load_models_for_symbol(symbol)
    rep    = bundle["evaluation_report"]
    meta   = bundle["metadata"]

    return {
        "status":  "success",
        "symbol":  symbol,
        "metrics": rep,
        "metadata": {
            "model_version":             meta.get("model_version"),
            "training_timestamp":         meta.get("training_timestamp"),
            "training_start_time":        meta.get("training_start_time"),
            "training_end_time":          meta.get("training_end_time"),
            "training_duration_seconds":  meta.get("training_duration_seconds"),
            "actual_training_device":     meta.get("actual_training_device"),
            "gpu_details":                meta.get("gpu_details"),
            "n_features":                 meta.get("n_features"),
            "sample_counts":              meta.get("sample_counts"),
            "date_ranges":                meta.get("date_ranges"),
            "preprocessing_version":      rep.get("preprocessing_version", "6.0"),
        },
    }


@router.get("/feature-importance/{symbol}")
async def get_feature_importance(symbol: str):
    """
    GET /api/ml/xgboost/feature-importance/{symbol}
    Returns ranked feature importance scores for both close and return models.
    """
    symbol = symbol.upper()
    if not check_models_exist(symbol):
        raise HTTPException(
            status_code=404,
            detail=f"No trained XGBoost models found for {symbol}. Run training first.",
        )

    bundle = load_models_for_symbol(symbol)
    rep = bundle["evaluation_report"]
    meta = bundle["metadata"]

    return {
        "status": "success",
        "symbol": symbol,
        "device": meta.get("actual_training_device", "cpu"),
        "close_model_features": rep["models"]["close_model"]["top_10_features"],
        "return_model_features": rep["models"]["return_model"]["top_10_features"],
    }


@router.get("/models")
async def get_trained_models():
    """
    GET /api/ml/xgboost/models
    Returns a list of all symbols with trained models available on disk.
    """
    models = list_trained_models()
    return {
        "status": "success",
        "count": len(models),
        "models": models,
    }

