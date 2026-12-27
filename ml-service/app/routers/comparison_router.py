"""
FastAPI Router: Model Comparison (XGBoost vs PyTorch LSTM)
Part 8: Side-by-side performance comparison under identical evaluation conditions
"""

import logging
from fastapi import APIRouter, HTTPException, Query
from ensemble.model_comparator import compare_models

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/compare/{symbol}")
async def get_model_comparison(symbol: str, interval: str = Query("1d")):
    """
    GET /api/ml/models/compare/{symbol}?interval=1d
    Returns rigorous side-by-side metric comparison between XGBoost, PyTorch LSTM,
    and a naive baseline over identical test observations.
    """
    sym = symbol.strip().upper()
    intv = interval.strip().lower()

    if intv not in ["1d", "1wk"]:
        raise HTTPException(status_code=400, detail="Interval must be '1d' or '1wk'.")

    try:
        comparison = compare_models(sym, intv)
        return comparison
    except Exception as e:
        logger.error(f"[ComparisonRouter] Comparison failed for {sym} ({intv}): {e}")
        raise HTTPException(status_code=500, detail=f"Comparison engine error: {str(e)}")

