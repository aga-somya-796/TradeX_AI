"""
TradeX AI - Machine Learning & Deep Learning Service
FastAPI entry point for XGBoost, PyTorch LSTM, and Historical Data endpoints.
"""

import sys
import os

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from app.routers import (
    historical_download,
    historical_data,
    preprocessing,
    xgboost_router,
    lstm_router,
    comparison_router,
    ensemble_router,
)

load_dotenv()

app = FastAPI(
    title="TradeX AI ML Service",
    description=(
        "Machine Learning & Deep Learning backend powered by XGBoost & PyTorch. "
        "Also provides historical market data download and access via Yahoo Finance (yfinance)."
    ),
    version="2.0.0"
)

origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(historical_download.router, prefix="/api/historical", tags=["Historical Download"])
app.include_router(historical_data.router,     prefix="/api/historical", tags=["Historical Data"])
app.include_router(preprocessing.router,       prefix="/api/ml/preprocessing", tags=["ML Preprocessing"])
app.include_router(xgboost_router.router,      prefix="/api/ml/xgboost", tags=["XGBoost Modeling"])
app.include_router(lstm_router.router,         prefix="/api/ml/lstm", tags=["PyTorch LSTM Modeling"])
app.include_router(comparison_router.router,   prefix="/api/ml/models", tags=["Model Comparison"])
app.include_router(ensemble_router.router,     prefix="/api/ml/ensemble", tags=["Hybrid Ensemble"])


@app.get("/health")
def health_check():
    """Service health-check endpoint."""
    return {
        "status": "success",
        "message": "TradeX AI ML service is running",
        "version": "2.0.0",
    }


@app.get("/")
def root():
    """Root info endpoint."""
    return {
        "service": "TradeX AI ML Service",
        "frameworks": ["FastAPI", "PyTorch", "XGBoost", "Scikit-Learn", "yfinance"],
        "endpoints": {
            "health": "/health",
            "historical_download": "/api/historical/download",
            "download_status": "/api/historical/download/status/{jobId}",
            "historical_data": "/api/historical/{symbol}",
            "historical_metadata": "/api/historical/{symbol}/metadata",
            "available_symbols": "/api/historical/symbols",
            "ml_preprocessing_run": "/api/ml/preprocessing/run",
            "ml_preprocessing_status": "/api/ml/preprocessing/status/{symbol}",
            "ml_preprocessing_report": "/api/ml/preprocessing/report/{symbol}",
            "xgboost_device": "/api/ml/xgboost/device",
            "xgboost_train": "/api/ml/xgboost/train",
            "xgboost_status": "/api/ml/xgboost/status/{symbol}",
            "xgboost_predict": "/api/ml/xgboost/predict",
            "xgboost_report": "/api/ml/xgboost/report/{symbol}",
            "xgboost_feature_importance": "/api/ml/xgboost/feature-importance/{symbol}",
            "xgboost_models": "/api/ml/xgboost/models",
        },
        "version": "2.0.0",
    }


if __name__ == "__main__":
    import uvicorn
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("app.main:app", host=host, port=port, reload=True)
