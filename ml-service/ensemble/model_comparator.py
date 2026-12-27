"""
TradeX AI - XGBoost vs PyTorch LSTM vs Hybrid Ensemble Comparison Engine
Part 8: Fair evaluation comparison against identical targets, test observations, and naive baseline.
"""

import os
import json
import logging
from typing import Dict, Any, Optional

from xgboost_module.config import MODELS_DIR as XGB_MODELS_DIR
from lstm_module.config import MODELS_DIR as LSTM_MODELS_DIR

logger = logging.getLogger(__name__)

BASE_ML_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENSEMBLE_MODELS_DIR = os.path.join(BASE_ML_DIR, "models", "ensemble")


def _load_xgboost_report(symbol: str, interval: str = "1d") -> Optional[Dict[str, Any]]:
    """Loads XGBoost evaluation report, supporting both interval subdirectories and root directory."""
    clean_sym = symbol.strip().upper()
    freq_path = os.path.join(XGB_MODELS_DIR, clean_sym, interval, "evaluation_report.json")
    if os.path.exists(freq_path):
        with open(freq_path, "r", encoding="utf-8") as f:
            return json.load(f)

    base_path = os.path.join(XGB_MODELS_DIR, clean_sym, "evaluation_report.json")
    if os.path.exists(base_path):
        with open(base_path, "r", encoding="utf-8") as f:
            return json.load(f)

    return None


def _load_lstm_report(symbol: str, interval: str = "1d") -> Optional[Dict[str, Any]]:
    """Loads LSTM evaluation report."""
    clean_sym = symbol.strip().upper()
    clean_int = interval.strip().lower()
    p = os.path.join(LSTM_MODELS_DIR, clean_sym, clean_int, "evaluation_report.json")
    if os.path.exists(p):
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    return None


def _load_ensemble_report(symbol: str, interval: str = "1d") -> Optional[Dict[str, Any]]:
    """Loads Hybrid Ensemble evaluation report if generated."""
    clean_sym = symbol.strip().upper()
    clean_int = interval.strip().lower()
    p = os.path.join(ENSEMBLE_MODELS_DIR, clean_sym, clean_int, "evaluation_report.json")
    if os.path.exists(p):
        try:
            with open(p, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return None


def compare_models(symbol: str, interval: str = "1d") -> Dict[str, Any]:
    """
    Performs side-by-side metric comparison between XGBoost, PyTorch LSTM,
    Hybrid Ensemble, and a Naive Persistence Baseline under identical test observations.

    Task 3 Metrics:
    - Return MAE, MSE, RMSE, R²
    - Directional accuracy (binary sign match on non-zero return)
    - Three-class accuracy (Bullish / Neutral / Bearish match)
    - Macro F1, Weighted F1
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()

    xgb_rep = _load_xgboost_report(clean_symbol, clean_interval)
    lstm_rep = _load_lstm_report(clean_symbol, clean_interval)
    hyb_rep = _load_ensemble_report(clean_symbol, clean_interval)

    # If ensemble report not saved yet but both models exist, evaluate on-demand
    if not hyb_rep and xgb_rep and lstm_rep:
        try:
            from ensemble.hybrid_ensemble import evaluate_hybrid_ensemble
            hyb_rep = evaluate_hybrid_ensemble(clean_symbol, clean_interval)
        except Exception as e:
            logger.warning(f"Could not compute on-demand ensemble report for {clean_symbol}: {e}")

    if not xgb_rep and not lstm_rep:
        raise FileNotFoundError(
            f"Neither XGBoost nor LSTM models are trained for {clean_symbol} ({clean_interval})."
        )

    xgb_available = xgb_rep is not None
    lstm_available = lstm_rep is not None
    hybrid_available = hyb_rep is not None

    def _extract_model_metrics(rep):
        if not rep:
            return None
        c_test = rep.get("models", {}).get("close_model", {}).get("test_metrics", {})
        r_test = rep.get("models", {}).get("return_model", {}).get("test_metrics", {})
        d_test = rep.get("direction_classification", {}).get("test", {})

        return {
            "close_mae": c_test.get("mae"),
            "close_mse": c_test.get("mse"),
            "close_rmse": c_test.get("rmse"),
            "close_r2": c_test.get("r2_score"),
            "return_mae": r_test.get("mae"),
            "return_mse": r_test.get("mse"),
            "return_rmse": r_test.get("rmse"),
            "return_r2": r_test.get("r2_score"),
            "directional_accuracy_pct": d_test.get("directional_accuracy_pct", r_test.get("directional_accuracy_pct")),
            "classification_accuracy": d_test.get("classification_accuracy", d_test.get("accuracy")),
            "macro_precision": d_test.get("macro_precision"),
            "macro_recall": d_test.get("macro_recall"),
            "macro_f1": d_test.get("macro_f1"),
            "weighted_f1": d_test.get("weighted_f1"),
            "training_duration": rep.get("training_duration_seconds"),
            "training_device": rep.get("device_used", "cpu"),
            "sample_counts": rep.get("sample_counts", {}),
            "date_ranges": rep.get("date_ranges", {}),
        }

    xgb_metrics = _extract_model_metrics(xgb_rep)
    lstm_metrics = _extract_model_metrics(lstm_rep)

    # Hybrid metrics from ensemble report
    hybrid_metrics = None
    if hyb_rep and "test_metrics" in hyb_rep and "hybrid_ensemble" in hyb_rep["test_metrics"]:
        hm = hyb_rep["test_metrics"]["hybrid_ensemble"]
        hybrid_metrics = {
            "close_mae": hm.get("close_mae"),
            "close_rmse": hm.get("close_rmse"),
            "close_r2": hm.get("close_r2"),
            "return_mae": hm.get("return_mae"),
            "return_mse": hm.get("return_mse"),
            "return_rmse": hm.get("return_rmse"),
            "return_r2": hm.get("return_r2"),
            "directional_accuracy_pct": hm.get("directional_accuracy_pct"),
            "classification_accuracy": hm.get("classification_accuracy"),
            "macro_f1": hm.get("macro_f1"),
            "weighted_f1": hm.get("weighted_f1"),
        }

    # Naive baseline (from ensemble report or LSTM report)
    naive_metrics = None
    if hyb_rep and "test_metrics" in hyb_rep and "naive_baseline" in hyb_rep["test_metrics"]:
        nb = hyb_rep["test_metrics"]["naive_baseline"]
        naive_metrics = {
            "close_mae": nb.get("close_mae"),
            "close_rmse": nb.get("close_rmse"),
            "return_mae": nb.get("return_mae"),
            "return_mse": nb.get("return_mse"),
            "return_rmse": nb.get("return_rmse"),
            "return_r2": nb.get("return_r2"),
            "directional_accuracy_pct": nb.get("directional_accuracy_pct"),
            "classification_accuracy": nb.get("classification_accuracy"),
            "macro_f1": nb.get("macro_f1"),
            "weighted_f1": nb.get("weighted_f1"),
            "definition": "Persistence model (P_{t+1}=P_t, R_{t+1}=0.0). Always predicts NEUTRAL.",
        }
    elif lstm_rep and "naive_baseline_test" in lstm_rep:
        nb = lstm_rep["naive_baseline_test"]
        c_nb = nb.get("close_metrics", {})
        r_nb = nb.get("return_metrics", {})
        d_nb = nb.get("direction_metrics", {})
        naive_metrics = {
            "close_mae": c_nb.get("mae"),
            "close_rmse": c_nb.get("rmse"),
            "return_mae": r_nb.get("mae"),
            "return_mse": r_nb.get("mse"),
            "return_rmse": r_nb.get("rmse"),
            "return_r2": r_nb.get("r2_score"),
            "directional_accuracy_pct": d_nb.get("directional_accuracy_pct"),
            "classification_accuracy": d_nb.get("classification_accuracy"),
            "macro_f1": d_nb.get("macro_f1"),
            "weighted_f1": d_nb.get("weighted_f1"),
            "definition": "Persistence model (P_{t+1}=P_t, R_{t+1}=0.0). Always predicts NEUTRAL.",
        }

    # Required metrics table (Task 3)
    metric_keys = [
        ("Return RMSE", "return_rmse", "lower_better"),
        ("Return MAE", "return_mae", "lower_better"),
        ("Return MSE", "return_mse", "lower_better"),
        ("Return R²", "return_r2", "higher_better"),
        ("Directional Accuracy (%)", "directional_accuracy_pct", "higher_better"),
        ("Three-Class Accuracy", "classification_accuracy", "higher_better"),
        ("Macro F1-Score", "macro_f1", "higher_better"),
        ("Weighted F1-Score", "weighted_f1", "higher_better"),
    ]

    comparison_table = []
    wins_count = {"XGBoost": 0, "LSTM": 0, "Hybrid Ensemble": 0, "Naive Baseline": 0, "Tie": 0}

    for label, key, criteria in metric_keys:
        xgb_val = xgb_metrics.get(key) if xgb_metrics else None
        lstm_val = lstm_metrics.get(key) if lstm_metrics else None
        hyb_val = hybrid_metrics.get(key) if hybrid_metrics else None
        naive_val = naive_metrics.get(key) if naive_metrics else None

        # Compare candidates
        candidates = []
        if xgb_val is not None:
            candidates.append(("XGBoost", float(xgb_val)))
        if lstm_val is not None:
            candidates.append(("LSTM", float(lstm_val)))
        if hyb_val is not None:
            candidates.append(("Hybrid Ensemble", float(hyb_val)))

        winner = "N/A"
        if candidates:
            if criteria == "lower_better":
                best_val = min(c[1] for c in candidates)
                best_names = [c[0] for c in candidates if abs(c[1] - best_val) < 1e-6]
            else:
                best_val = max(c[1] for c in candidates)
                best_names = [c[0] for c in candidates if abs(c[1] - best_val) < 1e-6]

            if len(best_names) == 1:
                winner = best_names[0]
                wins_count[winner] = wins_count.get(winner, 0) + 1
            else:
                winner = "Tie (" + ", ".join(best_names) + ")"
                wins_count["Tie"] += 1

        comparison_table.append({
            "metric": label,
            "metric_key": key,
            "xgboost": xgb_val,
            "lstm": lstm_val,
            "hybrid": hyb_val,
            "naive_baseline": naive_val,
            "criteria": criteria,
            "winner": winner,
        })

    # Honest Summary Analysis
    if xgb_available and lstm_available:
        x_w = wins_count.get("XGBoost", 0)
        l_w = wins_count.get("LSTM", 0)
        h_w = wins_count.get("Hybrid Ensemble", 0)

        if x_w >= l_w and x_w >= h_w:
            summary = (
                f"Standalone XGBoost leads performance ({x_w}/{len(metric_keys)} metrics won) on {clean_symbol} ({clean_interval}). "
                f"Validation weights assign {hyb_rep.get('weights', {}).get('xgboost', 0.95)*100:.0f}% to XGBoost."
                if hyb_rep else f"Standalone XGBoost leads performance on {clean_symbol} ({clean_interval})."
            )
        elif h_w > x_w and h_w >= l_w:
            summary = f"Hybrid Ensemble outperforms individual models ({h_w}/{len(metric_keys)} metrics won) on {clean_symbol} ({clean_interval})."
        elif l_w > x_w and l_w > h_w:
            summary = f"PyTorch LSTM outperforms XGBoost on {l_w}/{len(metric_keys)} metrics for {clean_symbol} ({clean_interval})."
        else:
            summary = f"Models show balanced or tied performance across tested metrics for {clean_symbol} ({clean_interval})."
    elif xgb_available:
        summary = f"Only XGBoost is trained for {clean_symbol} ({clean_interval}). PyTorch LSTM training is pending."
    else:
        summary = f"Only PyTorch LSTM is trained for {clean_symbol} ({clean_interval}). XGBoost training is pending."

    return {
        "symbol": clean_symbol,
        "interval": clean_interval,
        "xgboost_available": xgb_available,
        "lstm_available": lstm_available,
        "hybrid_available": hybrid_available,
        "summary": summary,
        "scorecard": {
            "xgboost_wins": wins_count.get("XGBoost", 0),
            "lstm_wins": wins_count.get("LSTM", 0),
            "hybrid_wins": wins_count.get("Hybrid Ensemble", 0),
            "ties": wins_count.get("Tie", 0),
            "total_metrics": len(metric_keys),
        },
        "comparison_table": comparison_table,
        "xgboost_metrics": xgb_metrics,
        "lstm_metrics": lstm_metrics,
        "hybrid_metrics": hybrid_metrics,
        "naive_baseline_metrics": naive_metrics,
    }
