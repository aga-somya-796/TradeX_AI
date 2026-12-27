"""
TradeX AI - XGBoost Model Inference & Prediction Pipeline
Part 7 Enhancement: Explicit NEXT_WEEKLY_CANDLE horizon, data_as_of_date,
last_historical_candle_date, and target_period. No uncalibrated confidence labels.
"""

import os
import json
import logging
import pandas as pd
import numpy as np
from datetime import datetime, timezone, timedelta
from typing import Dict, Any
from xgboost_module.config import (
    PROCESSED_DATA_DIR,
    BULLISH_THRESHOLD,
    BEARISH_THRESHOLD,
    MODEL_VERSION,
)
from xgboost_module.model_manager import load_models_for_symbol, check_models_exist

logger = logging.getLogger(__name__)

# Daily model forecasts one trading day forward
FORECAST_HORIZON = "NEXT_TRADING_DAY"


def _next_trading_day(date_str: str) -> str:
    """
    Given a date string (YYYY-MM-DD), return the next business day (skipping weekends).
    """
    try:
        dt = pd.to_datetime(date_str).date()
        # Monday=0, Tuesday=1, Wednesday=2, Thursday=3, Friday=4, Saturday=5, Sunday=6
        if dt.weekday() == 4:     # Friday -> Monday (+3 days)
            days = 3
        elif dt.weekday() == 5:   # Saturday -> Monday (+2 days)
            days = 2
        elif dt.weekday() == 6:   # Sunday -> Monday (+1 day)
            days = 1
        else:                     # Monday - Thursday -> next day (+1 day)
            days = 1
        next_day = dt + timedelta(days=days)
        return str(next_day)
    except Exception:
        return "Unknown"


def generate_prediction_for_symbol(symbol: str) -> Dict[str, Any]:
    """
    Generates next-period price and return forecast for a given stock symbol.

    The model operates on DAILY OHLCV candles (yfinance interval='1d').
    Forecast horizon is "NEXT_TRADING_DAY".

    Steps:
    1. Verify trained models exist.
    2. Load trained close and return models.
    3. Load latest inference observation from Part 6.
    4. Validate feature columns and order.
    5. Generate regression predictions.
    6. Classify market direction (BULLISH / BEARISH / NEUTRAL).
    7. Compute target_period (next business day from last historical candle date).
    """
    clean_symbol = symbol.strip().upper()

    if not check_models_exist(clean_symbol):
        raise FileNotFoundError(
            f"No trained XGBoost models found for {clean_symbol}. "
            f"Please train the model first via POST /api/ml/xgboost/train."
        )

    # ── Load models ──────────────────────────────────────────────────────────
    model_bundle = load_models_for_symbol(clean_symbol)
    close_model  = model_bundle["close_model"]
    return_model = model_bundle["return_model"]
    meta         = model_bundle["metadata"]
    eval_rep     = model_bundle["evaluation_report"]

    expected_features = meta.get("feature_columns", [])
    if not expected_features:
        raise ValueError(f"Feature column definitions missing in metadata for {clean_symbol}.")

    # ── Load latest inference observation from Part 6 ─────────────────────────
    inf_csv_path = os.path.join(PROCESSED_DATA_DIR, clean_symbol, f"{clean_symbol}_inference.csv")
    if not os.path.exists(inf_csv_path):
        raise FileNotFoundError(
            f"Inference observation dataset not found for {clean_symbol} at {inf_csv_path}. "
            f"Please run the Part 6 preprocessing pipeline first."
        )

    inf_df = pd.read_csv(inf_csv_path)
    if inf_df.empty:
        raise ValueError(f"Inference dataset is empty for {clean_symbol}.")

    # Use the latest row
    latest_row = inf_df.iloc[[-1]]

    # ── Date metadata ─────────────────────────────────────────────────────────
    last_candle_date = (
        str(latest_row["Date"].iloc[0])
        if "Date" in latest_row.columns
        else "unknown"
    )
    data_as_of_date = last_candle_date  # Data is current as of this weekly candle

    # Target period: next trading day
    target_candle_date = _next_trading_day(last_candle_date)
    target_period      = f"Trading Day {target_candle_date}"

    # ── Feature extraction ───────────────────────────────────────────────────
    missing_feats = [col for col in expected_features if col not in latest_row.columns]
    if missing_feats:
        raise ValueError(
            f"Missing required features in inference data for {clean_symbol}: {missing_feats}"
        )

    X_inf = latest_row[expected_features]

    # ── Generate predictions ──────────────────────────────────────────────────
    latest_actual_close = float(latest_row["Close"].iloc[0])
    pred_close_raw  = float(close_model.predict(X_inf)[0])
    pred_return_raw = float(return_model.predict(X_inf)[0])

    # Direct regression head output
    direct_close_prediction = max(0.01, round(pred_close_raw, 2))
    pred_return_pct = round(pred_return_raw * 100, 4)

    # Return-based close prediction: latest_actual_close * (1 + predicted_return_pct / 100)
    return_based_close_prediction = max(0.01, round(latest_actual_close * (1.0 + (pred_return_pct / 100.0)), 2))

    # Standard predicted_close uses the economically consistent return-based close
    predicted_close = return_based_close_prediction

    # ── Direction classification ──────────────────────────────────────────────
    if pred_return_raw > BULLISH_THRESHOLD:
        direction = "BULLISH"
    elif pred_return_raw < BEARISH_THRESHOLD:
        direction = "BEARISH"
    else:
        direction = "NEUTRAL"

    now_utc = datetime.now(timezone.utc).isoformat()

    # ── Evaluation summary (from stored report) ───────────────────────────────
    close_m = eval_rep.get("models", {}).get("close_model", {})
    ret_m   = eval_rep.get("models", {}).get("return_model", {})
    cls_m   = eval_rep.get("direction_classification", {})

    return {
        "status":  "success",
        "symbol":  clean_symbol,

        # ── Timing & horizon ─────────────────────────────────────────────────
        "analysis_generated_at":       now_utc,
        "last_historical_candle_date": last_candle_date,
        "data_as_of_date":             data_as_of_date,
        "forecast_horizon":            FORECAST_HORIZON,
        "target_period":               target_period,
        "target_candle_date":          target_candle_date,

        # ── Prediction values ────────────────────────────────────────────────
        "latest_actual_close":          round(latest_actual_close, 2),
        "reference_close":              round(latest_actual_close, 2),
        "predicted_close":              predicted_close,
        "direct_close_prediction":      direct_close_prediction,
        "return_based_close_prediction": return_based_close_prediction,
        "predicted_return_pct":         pred_return_pct,
        "predicted_direction":          direction,

        # ── Direction thresholds (for transparency) ──────────────────────────
        "direction_thresholds": {
            "bullish": f"> +{round(BULLISH_THRESHOLD * 100, 1)}%",
            "bearish": f"< {round(BEARISH_THRESHOLD * 100, 1)}%",
            "neutral": "Between thresholds (inclusive)",
        },

        # ── Model metadata ───────────────────────────────────────────────────
        "model_used":    "XGBoost Dual Regressor",
        "model_version": meta.get("model_version", MODEL_VERSION),
        "device_used":   meta.get("actual_training_device", "cpu"),
        "gpu_details":   meta.get("gpu_details"),

        # ── Performance summary (from stored evaluation report) ──────────────
        "performance_summary": {
            "close_model": {
                "test_rmse":  close_m.get("test_metrics", {}).get("rmse"),
                "test_mae":   close_m.get("test_metrics", {}).get("mae"),
                "test_r2":    close_m.get("test_metrics", {}).get("r2_score"),
            },
            "return_model": {
                "test_rmse":         ret_m.get("test_metrics", {}).get("rmse"),
                "test_directional_acc_pct": ret_m.get("test_metrics", {}).get("directional_accuracy_pct"),
            },
            "direction_classification": {
                "test_accuracy":   cls_m.get("test", {}).get("accuracy"),
                "test_macro_f1":   cls_m.get("test", {}).get("macro_f1"),
                "note": "Derived from return predictions using ±0.5% thresholds",
            },
        },

        # ── Disclaimer ──────────────────────────────────────────────────────
        "disclaimer": (
            "This is a next-trading-day forecast generated by an XGBoost regression model "
            "trained on historical daily OHLCV data. It is an educational ML estimate and does "
            "NOT constitute financial advice. Past model performance does not guarantee future accuracy."
        ),
    }
