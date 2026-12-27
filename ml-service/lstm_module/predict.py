"""
TradeX AI - PyTorch LSTM Inference & Prediction Pipeline
Part 8: Generates next-period price & return forecast from latest sequence
"""

import os
import pandas as pd
import numpy as np
import torch
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, Tuple
from lstm_module.config import (
    DEFAULT_SEQUENCE_LENGTH,
    BULLISH_THRESHOLD,
    BEARISH_THRESHOLD,
    MODEL_VERSION,
)
from lstm_module.device_manager import get_device
from lstm_module.dataset_loader import get_processed_directory
from lstm_module.sequence_builder import build_inference_sequence
from lstm_module.model_manager import load_lstm_bundle, check_lstm_models_exist


def _compute_next_target_date(as_of_date_str: str, interval: str = "1d") -> Tuple[str, str, str]:
    """
    Computes exact next calendar target date, period label, and forecast horizon.
    Handles business days (skips Saturday/Sunday).
    """
    clean_interval = interval.strip().lower()
    try:
        dt = pd.to_datetime(as_of_date_str).date()
    except Exception:
        dt = datetime.now(timezone.utc).date()

    if clean_interval == "1wk":
        # Weekly: anchor to Monday of next week
        days_ahead = 7 - dt.weekday()
        if days_ahead == 7:
            days_ahead = 7
        target_dt = dt + timedelta(days=days_ahead)
        target_str = str(target_dt)
        return target_str, f"Week of {target_str}", "NEXT_WEEKLY_CANDLE"
    else:
        # Daily: next business day
        # 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
        if dt.weekday() == 4:     # Friday -> Monday
            days = 3
        elif dt.weekday() == 5:   # Saturday -> Monday
            days = 2
        elif dt.weekday() == 6:   # Sunday -> Monday
            days = 1
        else:                     # Mon-Thu -> next day
            days = 1
        target_dt = dt + timedelta(days=days)
        target_str = str(target_dt)
        return target_str, f"Trading Day {target_str}", "NEXT_TRADING_DAY"


def generate_lstm_prediction(symbol: str, interval: str = "1d") -> Dict[str, Any]:
    """
    Generates single-step forward price and return forecast for a given stock symbol and interval.
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()

    if not check_lstm_models_exist(clean_symbol, clean_interval):
        raise FileNotFoundError(
            f"No trained LSTM model found for {clean_symbol} ({clean_interval}). "
            f"Please train the model via POST /api/ml/lstm/train first."
        )

    device = get_device()
    bundle = load_lstm_bundle(clean_symbol, clean_interval, device=device)
    model = bundle["model"]
    meta = bundle["metadata"]
    eval_rep = bundle["evaluation_report"]

    expected_features = meta.get("feature_columns", [])
    seq_length = int(meta.get("sequence_length", DEFAULT_SEQUENCE_LENGTH))

    # Load dataset to extract latest sequence
    proc_dir = get_processed_directory(clean_symbol, clean_interval)
    test_csv = os.path.join(proc_dir, f"{clean_symbol}_test.csv")
    inf_csv = os.path.join(proc_dir, f"{clean_symbol}_inference.csv")

    if not os.path.exists(test_csv) or not os.path.exists(inf_csv):
        raise FileNotFoundError(f"Processed test/inference files missing in {proc_dir}.")

    test_df = pd.read_csv(test_csv)
    inf_df = pd.read_csv(inf_csv)

    # Build sequence
    seq_tensor, as_of_date = build_inference_sequence(test_df, inf_df, expected_features, seq_length=seq_length)
    seq_tensor = seq_tensor.to(device)

    # Predict
    model.eval()
    with torch.no_grad():
        pred_c, pred_r = model(seq_tensor)

    pred_close_raw = float(pred_c.cpu().numpy().item())
    pred_return_raw = float(pred_r.cpu().numpy().item())

    # Extract latest reference close from inference observation
    latest_actual_close = float(inf_df["Close"].iloc[-1])

    # Direct regression head output
    direct_close_prediction = max(0.01, round(pred_close_raw, 2))
    pred_return_pct = round(pred_return_raw * 100, 4)

    # Return-based close prediction: latest_actual_close * (1 + predicted_return_pct / 100)
    return_based_close_prediction = max(0.01, round(latest_actual_close * (1.0 + (pred_return_pct / 100.0)), 2))

    # Standard predicted_close uses the economically consistent return-based close
    predicted_close = return_based_close_prediction

    # Classify direction
    if pred_return_raw > BULLISH_THRESHOLD:
        direction = "BULLISH"
    elif pred_return_raw < BEARISH_THRESHOLD:
        direction = "BEARISH"
    else:
        direction = "NEUTRAL"

    target_date, target_period, horizon = _compute_next_target_date(as_of_date, clean_interval)
    now_utc = datetime.now(timezone.utc).isoformat()

    close_test = eval_rep.get("models", {}).get("close_model", {}).get("test_metrics", {})
    return_test = eval_rep.get("models", {}).get("return_model", {}).get("test_metrics", {})
    dir_test = eval_rep.get("direction_classification", {}).get("test", {})

    return {
        "status": "success",
        "symbol": clean_symbol,
        "interval": clean_interval,
        "model_type": "LSTM",
        "analysis_generated_at": now_utc,
        "last_historical_candle_date": as_of_date,
        "data_as_of_date": as_of_date,
        "forecast_horizon": horizon,
        "target_period": target_period,
        "target_candle_date": target_date,
        "latest_actual_close": round(latest_actual_close, 2),
        "reference_close": round(latest_actual_close, 2),
        "predicted_close": predicted_close,
        "direct_close_prediction": direct_close_prediction,
        "return_based_close_prediction": return_based_close_prediction,
        "predicted_return_pct": pred_return_pct,
        "predicted_direction": direction,
        "direction_thresholds": {
            "bullish": f"> +{round(BULLISH_THRESHOLD * 100, 1)}%",
            "bearish": f"< {round(BEARISH_THRESHOLD * 100, 1)}%",
            "neutral": "Between thresholds (inclusive)",
        },
        "model_used": "PyTorch StockDualLSTM",
        "model_version": meta.get("model_version", MODEL_VERSION),
        "device_used": meta.get("actual_training_device", "cpu"),
        "gpu_details": meta.get("gpu_details"),
        "sequence_length": seq_length,
        "performance_summary": {
            "close_model": {
                "test_rmse": close_test.get("rmse"),
                "test_mae": close_test.get("mae"),
                "test_r2": close_test.get("r2_score"),
            },
            "return_model": {
                "test_rmse": return_test.get("rmse"),
                "test_mae": return_test.get("mae"),
                "test_directional_acc_pct": dir_test.get("directional_accuracy_pct"),
            },
            "direction_classification": {
                "test_accuracy": dir_test.get("classification_accuracy"),
                "test_macro_f1": dir_test.get("macro_f1"),
                "note": "Derived from return predictions using ±0.5% thresholds",
            },
        },
        "disclaimer": (
            f"This is a {horizon} forecast generated by a PyTorch StockDualLSTM model "
            f"trained on historical {clean_interval} OHLCV data. It is an educational ML estimate and does "
            f"NOT constitute financial advice. Past performance does not guarantee future results."
        ),
    }
