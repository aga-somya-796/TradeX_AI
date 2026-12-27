"""
FastAPI Router: PyTorch LSTM Model Training, Evaluation & Prediction
Part 8: Dual-Head PyTorch LSTM Endpoints
"""

import os
import re
import json
import logging
from typing import Dict, Any, Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks, Query
from pydantic import BaseModel, field_validator

from lstm_module.device_manager import get_device_info
from lstm_module.pipeline import train_lstm_pipeline
from lstm_module.predict import generate_lstm_prediction
from lstm_module.model_manager import (
    check_lstm_models_exist,
    load_lstm_bundle,
    list_trained_lstm_models,
    get_lstm_model_dir,
)

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory tracking of active and recent LSTM training jobs: key = f"{symbol}_{interval}"
_LSTM_JOBS: Dict[str, Dict[str, Any]] = {}


class LSTMTrainRequest(BaseModel):
    symbol: str
    interval: str = "1d"
    sequence_length: int = 20
    epochs: int = 50
    batch_size: int = 32
    learning_rate: float = 0.001
    hidden_dim_1: int = 64
    hidden_dim_2: int = 32
    fc_dim: int = 32
    dropout: float = 0.2

    @field_validator("symbol")
    @classmethod
    def validate_symbol(cls, v: str) -> str:
        v = v.strip().upper()
        if not re.match(r"^[A-Z0-9.\-_]{1,15}$", v):
            raise ValueError("Invalid stock symbol format.")
        return v

    @field_validator("interval")
    @classmethod
    def validate_interval(cls, v: str) -> str:
        v = v.strip().lower()
        if v not in ["1d", "1wk"]:
            raise ValueError("Interval must be '1d' or '1wk'.")
        return v


class LSTMPredictRequest(BaseModel):
    symbol: str
    interval: str = "1d"

    @field_validator("symbol")
    @classmethod
    def validate_symbol(cls, v: str) -> str:
        v = v.strip().upper()
        if not re.match(r"^[A-Z0-9.\-_]{1,15}$", v):
            raise ValueError("Invalid stock symbol format.")
        return v

    @field_validator("interval")
    @classmethod
    def validate_interval(cls, v: str) -> str:
        v = v.strip().lower()
        if v not in ["1d", "1wk"]:
            raise ValueError("Interval must be '1d' or '1wk'.")
        return v


def _run_lstm_training_background(symbol: str, interval: str, params: Dict[str, Any]):
    """Background worker for PyTorch LSTM training with progress tracking."""
    job_key = f"{symbol}_{interval}"
    job = _LSTM_JOBS[job_key]

    def _progress_cb(epoch_info: Dict[str, Any]):
        job["current_epoch"] = epoch_info.get("epoch")
        job["total_epochs"] = epoch_info.get("total_epochs")
        job["train_loss"] = epoch_info.get("train_loss")
        job["val_loss"] = epoch_info.get("val_loss")
        job["lr"] = epoch_info.get("lr")
        job["message"] = (
            f"Training Epoch {epoch_info.get('epoch')}/{epoch_info.get('total_epochs')} "
            f"(Train Loss: {epoch_info.get('train_loss'):.4f}, Val Loss: {epoch_info.get('val_loss'):.4f})"
        )

    try:
        job["status"] = "training"
        job["message"] = f"Initializing PyTorch LSTM sequence loader and network for {symbol} ({interval})..."

        res = train_lstm_pipeline(
            symbol=symbol,
            interval=interval,
            train_params=params,
            progress_callback=_progress_cb,
        )

        job["status"] = "completed"
        job["message"] = f"PyTorch LSTM model trained and evaluated successfully on {res['device'].upper()}."
        job["device"] = res.get("device", "cpu")
        job["gpu_name"] = res.get("gpu_details")
        job["metadata"] = res["metadata"]
        job["evaluation_report"] = res["evaluation_report"]
        job["training_history"] = res["training_history"]

        logger.info(f"[LSTMRouter] LSTM training completed successfully for {symbol} ({interval}).")
    except Exception as e:
        job["status"] = "failed"
        job["message"] = f"LSTM training failed: {str(e)}"
        job["error"] = str(e)
        logger.error(f"[LSTMRouter] LSTM training failed for {symbol} ({interval}): {e}")


@router.get("/device")
async def get_lstm_device_status():
    """
    GET /api/ml/lstm/device
    Returns PyTorch hardware acceleration details, CUDA availability, and device info.
    """
    info = get_device_info()
    return {
        "status": "success",
        "device_info": info,
    }


@router.post("/train")
async def train_lstm_model(request: LSTMTrainRequest, background_tasks: BackgroundTasks):
    """
    POST /api/ml/lstm/train
    Initiates background PyTorch LSTM training using chronological sequences.
    """
    symbol = request.symbol
    interval = request.interval
    job_key = f"{symbol}_{interval}"

    # Prevent concurrent duplicate jobs
    if job_key in _LSTM_JOBS and _LSTM_JOBS[job_key].get("status") in ("queued", "training"):
        return {
            "status": "in_progress",
            "message": f"LSTM training already in progress for {symbol} ({interval}).",
            "job": _LSTM_JOBS[job_key],
        }

    train_params = {
        "sequence_length": request.sequence_length,
        "epochs": request.epochs,
        "batch_size": request.batch_size,
        "learning_rate": request.learning_rate,
        "hidden_dim_1": request.hidden_dim_1,
        "hidden_dim_2": request.hidden_dim_2,
        "fc_dim": request.fc_dim,
        "dropout": request.dropout,
    }

    _LSTM_JOBS[job_key] = {
        "symbol": symbol,
        "interval": interval,
        "status": "queued",
        "message": f"PyTorch LSTM training queued for {symbol} ({interval})...",
        "current_epoch": 0,
        "total_epochs": request.epochs,
        "train_loss": None,
        "val_loss": None,
        "device": None,
        "gpu_name": None,
        "error": None,
    }

    background_tasks.add_task(_run_lstm_training_background, symbol, interval, train_params)

    return {
        "status": "queued",
        "symbol": symbol,
        "interval": interval,
        "message": f"PyTorch LSTM training started in background for {symbol} ({interval}).",
    }


@router.get("/status/{symbol}")
async def get_lstm_status(symbol: str, interval: str = Query("1d")):
    """
    GET /api/ml/lstm/status/{symbol}?interval=1d
    Polls current training status for an LSTM model.
    """
    sym = symbol.strip().upper()
    intv = interval.strip().lower()
    job_key = f"{sym}_{intv}"

    if job_key in _LSTM_JOBS:
        return {
            "status": "success",
            "job": _LSTM_JOBS[job_key],
        }

    # If no in-memory active job, check if model exists on disk
    if check_lstm_models_exist(sym, intv):
        mdir = get_lstm_model_dir(sym, intv)
        try:
            with open(os.path.join(mdir, "metadata.json"), "r", encoding="utf-8") as f:
                meta = json.load(f)
            return {
                "status": "success",
                "job": {
                    "symbol": sym,
                    "interval": intv,
                    "status": "completed",
                    "message": f"PyTorch LSTM model for {sym} ({intv}) is trained and ready.",
                    "device": meta.get("actual_training_device", "cpu"),
                    "gpu_name": meta.get("gpu_details"),
                    "metadata": meta,
                },
            }
        except Exception:
            pass

    return {
        "status": "not_trained",
        "job": {
            "symbol": sym,
            "interval": intv,
            "status": "not_trained",
            "message": f"No LSTM model trained yet for {sym} ({intv}).",
        },
    }


@router.post("/predict")
async def predict_lstm(request: LSTMPredictRequest):
    """
    POST /api/ml/lstm/predict
    Generates out-of-sample prediction using the trained PyTorch LSTM model.
    """
    symbol = request.symbol
    interval = request.interval

    if not check_lstm_models_exist(symbol, interval):
        raise HTTPException(
            status_code=404,
            detail=f"PyTorch LSTM model not trained for {symbol} ({interval}). Please train the model first.",
        )

    try:
        prediction = generate_lstm_prediction(symbol, interval)
        return prediction
    except Exception as e:
        logger.error(f"[LSTMRouter] Prediction error for {symbol} ({interval}): {e}")
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")


@router.get("/report/{symbol}")
async def get_lstm_report(symbol: str, interval: str = Query("1d")):
    """
    GET /api/ml/lstm/report/{symbol}?interval=1d
    Retrieves full evaluation report including regression, direction classification,
    and confusion matrix for Train, Validation, and Test splits.
    """
    sym = symbol.strip().upper()
    intv = interval.strip().lower()

    if not check_lstm_models_exist(sym, intv):
        raise HTTPException(
            status_code=404,
            detail=f"No trained LSTM model or evaluation report found for {sym} ({intv}).",
        )

    mdir = get_lstm_model_dir(sym, intv)
    report_file = os.path.join(mdir, "evaluation_report.json")
    meta_file = os.path.join(mdir, "metadata.json")

    try:
        with open(report_file, "r", encoding="utf-8") as f:
            report = json.load(f)
        meta = {}
        if os.path.exists(meta_file):
            with open(meta_file, "r", encoding="utf-8") as f:
                meta = json.load(f)

        return {
            "status": "success",
            "symbol": sym,
            "interval": intv,
            "metadata": meta,
            "evaluation_report": report,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read evaluation report: {str(e)}")


@router.get("/models")
async def get_lstm_models():
    """
    GET /api/ml/lstm/models
    Lists all available trained PyTorch LSTM models on disk.
    """
    models = list_trained_lstm_models()
    return {
        "status": "success",
        "count": len(models),
        "models": models,
    }


@router.get("/metrics/{symbol}")
async def get_lstm_metrics(symbol: str, interval: str = Query("1d")):
    """
    GET /api/ml/lstm/metrics/{symbol}?interval=1d
    Direct alias to /report/{symbol} for consistency.
    """
    return await get_lstm_report(symbol, interval)
