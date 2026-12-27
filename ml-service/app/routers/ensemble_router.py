"""
FastAPI Router: Hybrid Ensemble Prediction & Evaluation
Part 8: Validation-weighted XGBoost + PyTorch LSTM Ensemble
"""

import re
import logging
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, field_validator

from ensemble.hybrid_ensemble import generate_hybrid_prediction, evaluate_hybrid_ensemble

logger = logging.getLogger(__name__)
router = APIRouter()


class EnsemblePredictRequest(BaseModel):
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


@router.post("/predict")
async def predict_hybrid_ensemble(request: EnsemblePredictRequest):
    """
    POST /api/ml/ensemble/predict
    Generates hybrid ensemble prediction combining XGBoost and PyTorch LSTM.
    Computes model agreement status and validation-optimal weights.
    Falls back gracefully if only one model is trained.
    """
    symbol = request.symbol
    interval = request.interval

    try:
        pred = generate_hybrid_prediction(symbol, interval)
        return pred
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"[EnsembleRouter] Hybrid prediction error for {symbol} ({interval}): {e}")
        raise HTTPException(status_code=500, detail=f"Hybrid ensemble prediction error: {str(e)}")


@router.get("/report/{symbol}")
async def get_ensemble_report(symbol: str, interval: str = Query("1d")):
    """
    GET /api/ml/ensemble/report/{symbol}?interval=1d
    Evaluates the hybrid ensemble on the untouched test split and compares against
    individual XGBoost, PyTorch LSTM, and naive baseline models.
    """
    sym = symbol.strip().upper()
    intv = interval.strip().lower()

    if intv not in ["1d", "1wk"]:
        raise HTTPException(status_code=400, detail="Interval must be '1d' or '1wk'.")

    try:
        report = evaluate_hybrid_ensemble(sym, intv)
        return report
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"[EnsembleRouter] Hybrid evaluation error for {sym} ({intv}): {e}")
        raise HTTPException(status_code=500, detail=f"Hybrid ensemble evaluation error: {str(e)}")

