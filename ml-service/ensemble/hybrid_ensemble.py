"""
TradeX AI - Hybrid Ensemble Prediction System
Part 8: Validation-optimized weighted ensemble combining XGBoost and PyTorch LSTM.
Provides model agreement diagnostics, hybrid test evaluation, and live inference.
"""

import os
import json
import logging
import numpy as np
import pandas as pd
from datetime import datetime, timezone
from typing import Dict, Any, Tuple, Optional

from xgboost_module.config import (
    BULLISH_THRESHOLD,
    BEARISH_THRESHOLD,
    MODEL_VERSION,
    MODELS_DIR as XGB_MODELS_DIR,
)
from lstm_module.config import (
    MODELS_DIR as LSTM_MODELS_DIR,
    PREPROCESSING_VERSION,
)
from xgboost_module.predict import generate_prediction_for_symbol as predict_xgboost
from lstm_module.predict import generate_lstm_prediction
from lstm_module.metrics import (
    calculate_regression_metrics,
    calculate_direction_metrics,
    calculate_naive_baseline,
)
from lstm_module.dataset_loader import load_lstm_dataset
from lstm_module.sequence_builder import build_sequences_for_split
from lstm_module.model_manager import load_lstm_bundle, check_lstm_models_exist
from xgboost_module.model_manager import load_models_for_symbol, check_models_exist

logger = logging.getLogger(__name__)

# Base directory for ensemble artifacts: ml-service/models/ensemble
BASE_ML_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENSEMBLE_MODELS_DIR = os.path.join(BASE_ML_DIR, "models", "ensemble")


def get_ensemble_metadata_path(symbol: str, interval: str = "1d") -> str:
    """Returns absolute file path to ensemble_metadata.json for symbol and interval."""
    clean_sym = symbol.strip().upper()
    clean_int = interval.strip().lower()
    return os.path.join(ENSEMBLE_MODELS_DIR, clean_sym, clean_int, "ensemble_metadata.json")


def save_ensemble_metadata(symbol: str, interval: str, metadata: Dict[str, Any]) -> str:
    """
    Persists ensemble metadata atomically under models/ensemble/{SYMBOL}/{interval}/.
    Also mirrors weights into lstm metadata.json if available.
    """
    path = get_ensemble_metadata_path(symbol, interval)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    temp_path = f"{path}.tmp"
    with open(temp_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    os.replace(temp_path, path)

    # Mirror into LSTM metadata
    try:
        clean_sym = symbol.strip().upper()
        clean_int = interval.strip().lower()
        lstm_mdir = os.path.join(LSTM_MODELS_DIR, clean_sym, clean_int)
        lstm_meta_path = os.path.join(lstm_mdir, "metadata.json")
        if os.path.exists(lstm_meta_path):
            with open(lstm_meta_path, "r", encoding="utf-8") as f:
                lmeta = json.load(f)
            lmeta["ensemble_weights"] = metadata.get("weights")
            lmeta["ensemble_metadata"] = metadata
            with open(lstm_meta_path, "w", encoding="utf-8") as f:
                json.dump(lmeta, f, indent=2)
    except Exception as e:
        logger.warning(f"Could not mirror ensemble weights to LSTM metadata: {e}")

    return path


def load_ensemble_metadata(symbol: str, interval: str = "1d") -> Optional[Dict[str, Any]]:
    """
    Loads saved ensemble metadata for symbol and interval.
    Validates weight sum == 1.0 and bounds [0.05, 0.95].
    """
    path = get_ensemble_metadata_path(symbol, interval)
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            weights = data.get("weights", {})
            w_xgb = float(weights.get("xgboost", -1))
            w_lstm = float(weights.get("lstm", -1))
            if (
                abs((w_xgb + w_lstm) - 1.0) < 1e-4
                and 0.05 <= w_xgb <= 0.95
                and 0.05 <= w_lstm <= 0.95
            ):
                return data
        except Exception as e:
            logger.warning(f"Error reading ensemble metadata at {path}: {e}")

    # Fallback: check LSTM metadata.json
    try:
        clean_sym = symbol.strip().upper()
        clean_int = interval.strip().lower()
        lstm_meta_path = os.path.join(LSTM_MODELS_DIR, clean_sym, clean_int, "metadata.json")
        if os.path.exists(lstm_meta_path):
            with open(lstm_meta_path, "r", encoding="utf-8") as f:
                lmeta = json.load(f)
            if "ensemble_metadata" in lmeta and isinstance(lmeta["ensemble_metadata"], dict):
                return lmeta["ensemble_metadata"]
            if "ensemble_weights" in lmeta and isinstance(lmeta["ensemble_weights"], dict):
                w_xgb = float(lmeta["ensemble_weights"].get("xgboost", -1))
                w_lstm = float(lmeta["ensemble_weights"].get("lstm", -1))
                if abs((w_xgb + w_lstm) - 1.0) < 1e-4 and 0.05 <= w_xgb <= 0.95 and 0.05 <= w_lstm <= 0.95:
                    return {
                        "symbol": clean_sym,
                        "interval": clean_int,
                        "weights": {"xgboost": w_xgb, "lstm": w_lstm},
                        "bounds": [0.05, 0.95],
                        "optimization_metric": "Validation Return MSE Minimization",
                        "calculated_at": lmeta.get("training_timestamp"),
                    }
    except Exception as e:
        logger.warning(f"Error checking LSTM metadata for ensemble weights: {e}")

    return None


def compute_optimal_weights_on_validation(
    xgb_val_returns: np.ndarray,
    lstm_val_returns: np.ndarray,
    true_val_returns: np.ndarray,
) -> Tuple[float, float, str]:
    """
    Computes optimal ensemble weights strictly on the VALIDATION split.
    Minimizes Mean Squared Error between hybrid return and actual return:
        MSE(w) = mean( (w * r_xgb + (1 - w) * r_lstm - r_true)^2 )

    Constraints:
    - w_xgb + w_lstm = 1.0
    - Both weights constrained to [0.05, 0.95] to prevent extreme single-model collapse.
    - Test set is NEVER used or touched for weight optimization.

    Returns:
        (w_xgb, w_lstm, optimization_notes)
    """
    if len(true_val_returns) == 0:
        raise ValueError("Cannot optimize ensemble weights on an empty validation dataset.")

    e_xgb = np.asarray(xgb_val_returns, dtype=np.float64) - np.asarray(true_val_returns, dtype=np.float64)
    e_lstm = np.asarray(lstm_val_returns, dtype=np.float64) - np.asarray(true_val_returns, dtype=np.float64)
    d = e_xgb - e_lstm

    denom = float(np.sum(d ** 2))
    if denom < 1e-10:
        # Both models made virtually identical validation predictions
        return 0.5, 0.5, "Equal weights (both models had identical validation error profiles)."

    # Analytical unconstrained minimizer: w* = - sum(e_lstm * d) / sum(d^2)
    w_unconstrained = - float(np.sum(e_lstm * d) / denom)

    # Regularized bounding: constrain weights to [0.05, 0.95]
    w_xgb = min(0.95, max(0.05, w_unconstrained))
    w_lstm = 1.0 - w_xgb

    note = (
        f"Validation MSE minimization: optimal w_xgb={w_xgb:.4f}, w_lstm={w_lstm:.4f} "
        f"(unconstrained={w_unconstrained:.4f}). Test set was strictly excluded from optimization."
    )
    return round(w_xgb, 4), round(w_lstm, 4), note


def get_or_compute_validation_weights(
    symbol: str, interval: str = "1d"
) -> Tuple[float, float, Dict[str, Any]]:
    """
    Loads saved validation weights or recomputes them on-demand using VALIDATION DATA ONLY.
    Never silently defaults to 50/50.
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()

    # 1. Attempt to load existing valid weights
    saved_meta = load_ensemble_metadata(clean_symbol, clean_interval)
    if saved_meta and "weights" in saved_meta:
        w_xgb = float(saved_meta["weights"]["xgboost"])
        w_lstm = float(saved_meta["weights"]["lstm"])
        if abs((w_xgb + w_lstm) - 1.0) < 1e-4 and 0.05 <= w_xgb <= 0.95 and 0.05 <= w_lstm <= 0.95:
            return w_xgb, w_lstm, saved_meta

    # 2. Recompute weights strictly on VALIDATION split
    logger.info(f"[HybridEnsemble] Computing validation optimal weights for {clean_symbol} ({clean_interval})...")
    ds = load_lstm_dataset(clean_symbol, clean_interval)
    feature_cols = ds["feature_columns"]
    train_df = ds["train_df"]
    val_df = ds["val_df"]

    xgb_bundle = load_models_for_symbol(clean_symbol)
    lstm_bundle = load_lstm_bundle(clean_symbol, clean_interval)

    xgb_return_model = xgb_bundle["return_model"]
    lstm_model = lstm_bundle["model"]
    seq_length = int(lstm_bundle["metadata"].get("sequence_length", 20))

    val_seqs, _, val_r_true, _ = build_sequences_for_split(
        val_df, feature_cols, seq_length=seq_length, context_df=train_df
    )
    val_feats = val_df[feature_cols].iloc[-len(val_seqs):]
    xgb_val_r = xgb_return_model.predict(val_feats)

    import torch
    lstm_model.eval()
    with torch.no_grad():
        _, lstm_val_r_t = lstm_model(torch.tensor(val_seqs, dtype=torch.float32))
    lstm_val_r = lstm_val_r_t.numpy().flatten()

    w_xgb, w_lstm, opt_note = compute_optimal_weights_on_validation(
        xgb_val_r, lstm_val_r, val_r_true
    )

    metadata = {
        "symbol": clean_symbol,
        "interval": clean_interval,
        "weights": {
            "xgboost": w_xgb,
            "lstm": w_lstm,
        },
        "bounds": [0.05, 0.95],
        "optimization_metric": "Validation Return MSE Minimization (Test set excluded)",
        "validation_sample_count": len(val_seqs),
        "calculated_at": datetime.now(timezone.utc).isoformat(),
        "training_data_version": PREPROCESSING_VERSION,
        "model_version": MODEL_VERSION,
        "xgb_model_id": f"XGBoost_{clean_symbol}",
        "lstm_model_id": f"PyTorch_DualLSTM_{clean_symbol}_{clean_interval}",
        "optimization_note": opt_note,
    }

    save_ensemble_metadata(clean_symbol, clean_interval, metadata)
    return w_xgb, w_lstm, metadata


def assess_model_agreement(
    xgb_dir: str,
    lstm_dir: str,
    xgb_ret: float,
    lstm_ret: float,
) -> Tuple[str, float, str]:
    """
    Assesses model agreement level and calculates return divergence.

    Status criteria:
    - HIGH AGREEMENT: Directions match and return difference <= 1.0%
    - PARTIAL AGREEMENT: Directions match (or one is neutral) and return difference <= 2.5%
    - LOW AGREEMENT: Opposite directions (Bullish vs Bearish) or return difference > 2.5%

    Returns:
        (agreement_status, divergence_pct, explanation)
    """
    divergence = abs(xgb_ret - lstm_ret)

    if xgb_dir == lstm_dir and divergence <= 1.0:
        status = "HIGH AGREEMENT"
        exp = f"Both models agree on {xgb_dir} direction with tight return spread of {divergence:.2f}%."
    elif (xgb_dir == lstm_dir or xgb_dir == "NEUTRAL" or lstm_dir == "NEUTRAL") and divergence <= 2.5:
        status = "PARTIAL AGREEMENT"
        exp = f"Models show partial agreement ({xgb_dir} vs {lstm_dir}) with return divergence of {divergence:.2f}%."
    else:
        status = "LOW AGREEMENT"
        exp = f"Models show directional divergence ({xgb_dir} vs {lstm_dir}) with return divergence of {divergence:.2f}%."

    return status, round(divergence, 2), exp


def generate_hybrid_prediction(symbol: str, interval: str = "1d") -> Dict[str, Any]:
    """
    Generates unified Hybrid Ensemble forecast for a stock symbol and frequency.

    Ensures:
    1. Both predictions correspond to the exact same symbol, interval, reference candle, and target date.
    2. Weights are loaded from validation data (or recomputed on validation data only). Never defaults to 50/50.
    3. Hybrid predicted close uses latest actual reference candle close:
       predicted_close = latest_actual_close * (1 + predicted_return_pct / 100)
    4. Distinguishes direct_close_prediction vs return_based_close_prediction.
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()

    xgb_exists = check_models_exist(clean_symbol)
    lstm_exists = check_lstm_models_exist(clean_symbol, clean_interval)

    if not xgb_exists and not lstm_exists:
        raise FileNotFoundError(
            f"No trained models found for {clean_symbol} ({clean_interval}). Train XGBoost and LSTM first."
        )

    # Single-model fallback 1: Only XGBoost available
    if xgb_exists and not lstm_exists:
        xgb_pred = predict_xgboost(clean_symbol)
        latest_close = float(xgb_pred.get("latest_actual_close") or xgb_pred.get("reference_close", 0.0))
        return {
            "status": "success",
            "symbol": clean_symbol,
            "interval": clean_interval,
            "ensemble_mode": "SINGLE_MODEL_FALLBACK",
            "model_name": "XGBoost (Single-Model Fallback)",
            "is_hybrid": False,
            "agreement_status": "SINGLE MODEL (XGBoost Only)",
            "agreement_explanation": "PyTorch LSTM model not yet trained. Displaying XGBoost single-model prediction.",
            "divergence_pct": 0.0,
            "weights": {"xgboost": 1.0, "lstm": 0.0},
            "latest_actual_close": latest_close,
            "reference_close": latest_close,
            "predicted_close": xgb_pred["predicted_close"],
            "return_based_close_prediction": xgb_pred.get("return_based_close_prediction", xgb_pred["predicted_close"]),
            "direct_close_prediction": xgb_pred.get("direct_close_prediction", xgb_pred["predicted_close"]),
            "predicted_return_pct": xgb_pred["predicted_return_pct"],
            "predicted_direction": xgb_pred["predicted_direction"],
            "forecast_horizon": xgb_pred["forecast_horizon"],
            "target_period": xgb_pred["target_period"],
            "target_candle_date": xgb_pred["target_candle_date"],
            "data_as_of_date": xgb_pred["data_as_of_date"],
            "last_historical_candle_date": xgb_pred["last_historical_candle_date"],
            "analysis_generated_at": datetime.now(timezone.utc).isoformat(),
            "evaluation_status": "PENDING",
            "individual_predictions": {
                "xgboost": xgb_pred,
                "lstm": None,
            },
        }

    # Single-model fallback 2: Only LSTM available
    if lstm_exists and not xgb_exists:
        lstm_pred = generate_lstm_prediction(clean_symbol, clean_interval)
        latest_close = float(lstm_pred.get("latest_actual_close") or lstm_pred.get("reference_close", 0.0))
        return {
            "status": "success",
            "symbol": clean_symbol,
            "interval": clean_interval,
            "ensemble_mode": "SINGLE_MODEL_FALLBACK",
            "model_name": "PyTorch LSTM (Single-Model Fallback)",
            "is_hybrid": False,
            "agreement_status": "SINGLE MODEL (LSTM Only)",
            "agreement_explanation": "XGBoost model not yet trained. Displaying LSTM single-model prediction.",
            "divergence_pct": 0.0,
            "weights": {"xgboost": 0.0, "lstm": 1.0},
            "latest_actual_close": latest_close,
            "reference_close": latest_close,
            "predicted_close": lstm_pred["predicted_close"],
            "return_based_close_prediction": lstm_pred.get("return_based_close_prediction", lstm_pred["predicted_close"]),
            "direct_close_prediction": lstm_pred.get("direct_close_prediction", lstm_pred["predicted_close"]),
            "predicted_return_pct": lstm_pred["predicted_return_pct"],
            "predicted_direction": lstm_pred["predicted_direction"],
            "forecast_horizon": lstm_pred["forecast_horizon"],
            "target_period": lstm_pred["target_period"],
            "target_candle_date": lstm_pred["target_candle_date"],
            "data_as_of_date": lstm_pred["data_as_of_date"],
            "last_historical_candle_date": lstm_pred["last_historical_candle_date"],
            "analysis_generated_at": datetime.now(timezone.utc).isoformat(),
            "evaluation_status": "PENDING",
            "individual_predictions": {
                "xgboost": None,
                "lstm": lstm_pred,
            },
        }

    # Case 3: Full Hybrid Ensemble
    xgb_pred = predict_xgboost(clean_symbol)
    lstm_pred = generate_lstm_prediction(clean_symbol, clean_interval)

    # Verification: Both model predictions must align on reference candle date and target date
    if xgb_pred.get("last_historical_candle_date") != lstm_pred.get("last_historical_candle_date"):
        raise ValueError(
            f"Reference candle date mismatch between models: "
            f"XGBoost={xgb_pred.get('last_historical_candle_date')}, LSTM={lstm_pred.get('last_historical_candle_date')}"
        )
    if xgb_pred.get("target_candle_date") != lstm_pred.get("target_candle_date"):
        raise ValueError(
            f"Target candle date mismatch between models: "
            f"XGBoost={xgb_pred.get('target_candle_date')}, LSTM={lstm_pred.get('target_candle_date')}"
        )

    # Retrieve or compute validation-optimal weights (never default to 50/50)
    w_xgb, w_lstm, weights_meta = get_or_compute_validation_weights(clean_symbol, clean_interval)

    # 1. Combine predicted returns (in %)
    r_xgb = float(xgb_pred["predicted_return_pct"])
    r_lstm = float(lstm_pred["predicted_return_pct"])
    hybrid_return_pct = round(w_xgb * r_xgb + w_lstm * r_lstm, 4)

    # 2. Derive hybrid predicted close using actual latest reference candle close
    latest_actual_close = float(xgb_pred.get("latest_actual_close") or lstm_pred.get("latest_actual_close", 0.0))
    if latest_actual_close <= 0:
        raise ValueError(f"Invalid reference close price ({latest_actual_close}) for {clean_symbol}.")

    return_based_close = max(0.01, round(latest_actual_close * (1.0 + (hybrid_return_pct / 100.0)), 2))

    # Also compute direct close prediction blended from regression heads
    xgb_direct = float(xgb_pred.get("direct_close_prediction", xgb_pred.get("predicted_close", 0.0)))
    lstm_direct = float(lstm_pred.get("direct_close_prediction", lstm_pred.get("predicted_close", 0.0)))
    direct_close_prediction = max(0.01, round(w_xgb * xgb_direct + w_lstm * lstm_direct, 2))

    # Standard predicted_close uses the economically sound return-based close
    predicted_close = return_based_close

    # 3. Classify hybrid direction
    hybrid_return_decimal = hybrid_return_pct / 100.0
    if hybrid_return_decimal > BULLISH_THRESHOLD:
        hybrid_dir = "BULLISH"
    elif hybrid_return_decimal < BEARISH_THRESHOLD:
        hybrid_dir = "BEARISH"
    else:
        hybrid_dir = "NEUTRAL"

    # 4. Agreement diagnostic
    agreement_status, divergence, agreement_exp = assess_model_agreement(
        xgb_pred["predicted_direction"],
        lstm_pred["predicted_direction"],
        r_xgb,
        r_lstm,
    )

    now_utc = datetime.now(timezone.utc).isoformat()

    return {
        "status": "success",
        "symbol": clean_symbol,
        "interval": clean_interval,
        "ensemble_mode": "HYBRID_ENSEMBLE",
        "model_name": "Validation-Weighted Hybrid Ensemble (XGBoost + PyTorch LSTM)",
        "is_hybrid": True,
        "analysis_generated_at": now_utc,
        "data_as_of_date": lstm_pred["data_as_of_date"],
        "last_historical_candle_date": lstm_pred["last_historical_candle_date"],
        "reference_candle_date": lstm_pred["last_historical_candle_date"],
        "latest_actual_close": round(latest_actual_close, 2),
        "reference_close": round(latest_actual_close, 2),
        "forecast_horizon": lstm_pred["forecast_horizon"],
        "target_period": lstm_pred["target_period"],
        "target_candle_date": lstm_pred["target_candle_date"],
        "weights": {
            "xgboost": w_xgb,
            "lstm": w_lstm,
            "selection_method": "Validation return MSE minimization (Test set excluded)",
            "bounds": [0.05, 0.95],
            "calculated_at": weights_meta.get("calculated_at"),
            "optimization_metric": weights_meta.get("optimization_metric"),
        },
        "predicted_return_pct": hybrid_return_pct,
        "predicted_close": predicted_close,
        "return_based_close_prediction": return_based_close,
        "direct_close_prediction": direct_close_prediction,
        "predicted_direction": hybrid_dir,
        "agreement_status": agreement_status,
        "divergence_pct": divergence,
        "agreement_explanation": agreement_exp,
        "evaluation_status": "PENDING",
        "individual_predictions": {
            "xgboost": xgb_pred,
            "lstm": lstm_pred,
        },
        "disclaimer": (
            "Hybrid prediction combines XGBoost and PyTorch LSTM outputs using validation-derived weights. "
            "Predicted close is calculated strictly from the latest market close adjusted by the blended return. "
            "It is an educational quantitative estimate and DOES NOT constitute financial advice."
        ),
    }


def evaluate_hybrid_ensemble(symbol: str, interval: str = "1d") -> Dict[str, Any]:
    """
    Evaluates Hybrid Ensemble on the untouched test split and compares against
    XGBoost, LSTM, and Naive Baseline under identical conditions.
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()

    if not check_models_exist(clean_symbol) or not check_lstm_models_exist(clean_symbol, clean_interval):
        raise FileNotFoundError(
            f"Both XGBoost and LSTM models must be trained to evaluate Hybrid Ensemble for {clean_symbol}."
        )

    # 1. Load dataset
    ds = load_lstm_dataset(clean_symbol, clean_interval)
    feature_cols = ds["feature_columns"]
    train_df = ds["train_df"]
    val_df = ds["val_df"]
    test_df = ds["test_df"]

    # 2. Load models
    xgb_bundle = load_models_for_symbol(clean_symbol)
    lstm_bundle = load_lstm_bundle(clean_symbol, clean_interval)

    xgb_close_model = xgb_bundle["close_model"]
    xgb_return_model = xgb_bundle["return_model"]
    lstm_model = lstm_bundle["model"]
    seq_length = int(lstm_bundle["metadata"].get("sequence_length", 20))

    # 3. Retrieve or compute validation weights (STRICTLY on validation data)
    w_xgb, w_lstm, weights_meta = get_or_compute_validation_weights(clean_symbol, clean_interval)

    # 4. Test sequences & predictions (evaluation ONLY)
    test_seqs, test_c_true, test_r_true, test_dates = build_sequences_for_split(
        test_df, feature_cols, seq_length=seq_length, context_df=val_df
    )
    test_feats = test_df[feature_cols].iloc[-len(test_seqs):]
    xgb_test_c = xgb_close_model.predict(test_feats)
    xgb_test_r = xgb_return_model.predict(test_feats)

    import torch
    lstm_model.eval()
    with torch.no_grad():
        lstm_test_c_t, lstm_test_r_t = lstm_model(torch.tensor(test_seqs, dtype=torch.float32))
    lstm_test_c = lstm_test_c_t.numpy().flatten()
    lstm_test_r = lstm_test_r_t.numpy().flatten()

    # Hybrid test predictions
    hybrid_test_r = w_xgb * xgb_test_r + w_lstm * lstm_test_r
    hybrid_test_c = w_xgb * xgb_test_c + w_lstm * lstm_test_c

    # 5. Compute metrics
    xgb_metrics_c = calculate_regression_metrics(test_c_true, xgb_test_c)
    xgb_metrics_r = calculate_regression_metrics(test_r_true, xgb_test_r)
    xgb_dir = calculate_direction_metrics(test_r_true, xgb_test_r)

    lstm_metrics_c = calculate_regression_metrics(test_c_true, lstm_test_c)
    lstm_metrics_r = calculate_regression_metrics(test_r_true, lstm_test_r)
    lstm_dir = calculate_direction_metrics(test_r_true, lstm_test_r)

    hybrid_metrics_c = calculate_regression_metrics(test_c_true, hybrid_test_c)
    hybrid_metrics_r = calculate_regression_metrics(test_r_true, hybrid_test_r)
    hybrid_dir = calculate_direction_metrics(test_r_true, hybrid_test_r)

    # Naive baseline on test
    date_to_close = dict(zip(test_df["Date"].astype(str), test_df["Close"]))
    ref_close_test = np.array([date_to_close.get(d, test_c_true[i]) for i, d in enumerate(test_dates)], dtype=np.float32)
    naive_base = calculate_naive_baseline(test_c_true, test_r_true, ref_close_test)

    # Determine whether hybrid outperformed individual models on test return RMSE and directional accuracy
    hybrid_vs_xgb_rmse = hybrid_metrics_r["rmse"] < xgb_metrics_r["rmse"]
    hybrid_vs_lstm_rmse = hybrid_metrics_r["rmse"] < lstm_metrics_r["rmse"]
    hybrid_vs_naive_rmse = hybrid_metrics_r["rmse"] < naive_base["return_metrics"]["rmse"]

    summary_note = (
        f"Hybrid Ensemble test evaluation: Return RMSE={hybrid_metrics_r['rmse']:.6f}, "
        f"Directional Acc={hybrid_dir['directional_accuracy_pct']}%. "
    )
    if not hybrid_vs_xgb_rmse:
        summary_note += (
            f"Note: Standalone XGBoost achieved lower Return RMSE ({xgb_metrics_r['rmse']:.6f}) "
            f"and higher Directional Accuracy ({xgb_dir['directional_accuracy_pct']}%) on this test set."
        )

    report = {
        "symbol": clean_symbol,
        "interval": clean_interval,
        "weights": {
            "xgboost": w_xgb,
            "lstm": w_lstm,
            "optimization_note": weights_meta.get("optimization_note"),
        },
        "sample_count": len(test_seqs),
        "test_metrics": {
            "xgboost": {
                "close_rmse": xgb_metrics_c["rmse"],
                "close_mae": xgb_metrics_c["mae"],
                "close_r2": xgb_metrics_c["r2_score"],
                "return_rmse": xgb_metrics_r["rmse"],
                "return_mae": xgb_metrics_r["mae"],
                "return_mse": xgb_metrics_r["mse"],
                "return_r2": xgb_metrics_r["r2_score"],
                "directional_accuracy_pct": xgb_dir["directional_accuracy_pct"],
                "classification_accuracy": xgb_dir["classification_accuracy"],
                "macro_f1": xgb_dir["macro_f1"],
                "weighted_f1": xgb_dir["weighted_f1"],
            },
            "lstm": {
                "close_rmse": lstm_metrics_c["rmse"],
                "close_mae": lstm_metrics_c["mae"],
                "close_r2": lstm_metrics_c["r2_score"],
                "return_rmse": lstm_metrics_r["rmse"],
                "return_mae": lstm_metrics_r["mae"],
                "return_mse": lstm_metrics_r["mse"],
                "return_r2": lstm_metrics_r["r2_score"],
                "directional_accuracy_pct": lstm_dir["directional_accuracy_pct"],
                "classification_accuracy": lstm_dir["classification_accuracy"],
                "macro_f1": lstm_dir["macro_f1"],
                "weighted_f1": lstm_dir["weighted_f1"],
            },
            "hybrid_ensemble": {
                "close_rmse": hybrid_metrics_c["rmse"],
                "close_mae": hybrid_metrics_c["mae"],
                "close_r2": hybrid_metrics_c["r2_score"],
                "return_rmse": hybrid_metrics_r["rmse"],
                "return_mae": hybrid_metrics_r["mae"],
                "return_mse": hybrid_metrics_r["mse"],
                "return_r2": hybrid_metrics_r["r2_score"],
                "directional_accuracy_pct": hybrid_dir["directional_accuracy_pct"],
                "classification_accuracy": hybrid_dir["classification_accuracy"],
                "macro_f1": hybrid_dir["macro_f1"],
                "weighted_f1": hybrid_dir["weighted_f1"],
                "confusion_matrix": hybrid_dir["confusion_matrix"],
            },
            "naive_baseline": {
                "close_rmse": naive_base["close_metrics"]["rmse"],
                "close_mae": naive_base["close_metrics"]["mae"],
                "return_rmse": naive_base["return_metrics"]["rmse"],
                "return_mae": naive_base["return_metrics"]["mae"],
                "return_mse": naive_base["return_metrics"]["mse"],
                "return_r2": naive_base["return_metrics"]["r2_score"],
                "directional_accuracy_pct": naive_base["direction_metrics"]["directional_accuracy_pct"],
                "classification_accuracy": naive_base["direction_metrics"]["classification_accuracy"],
                "macro_f1": naive_base["direction_metrics"]["macro_f1"],
                "weighted_f1": naive_base["direction_metrics"]["weighted_f1"],
                "definition": "Persistence model (P_{t+1}=P_t, R_{t+1}=0.0). Always predicts NEUTRAL.",
            },
        },
        "performance_assessment": {
            "summary": summary_note,
            "hybrid_beats_xgb_rmse": bool(hybrid_vs_xgb_rmse),
            "hybrid_beats_lstm_rmse": bool(hybrid_vs_lstm_rmse),
            "hybrid_beats_naive_rmse": bool(hybrid_vs_naive_rmse),
        },
    }

    # Save evaluation report to models/ensemble/{SYMBOL}/{interval}/evaluation_report.json
    rep_path = os.path.join(ENSEMBLE_MODELS_DIR, clean_symbol, clean_interval, "evaluation_report.json")
    os.makedirs(os.path.dirname(rep_path), exist_ok=True)
    with open(rep_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    return report
