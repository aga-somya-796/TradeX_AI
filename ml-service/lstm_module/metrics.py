"""
TradeX AI - LSTM Evaluation Metrics Engine
Part 8: Comprehensive regression metrics, derived market direction classification,
confusion matrix, and naive baseline calculation.
"""

import numpy as np
from typing import Dict, Any, List
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score,
    accuracy_score,
    precision_recall_fscore_support,
    confusion_matrix,
)
from lstm_module.config import BULLISH_THRESHOLD, BEARISH_THRESHOLD, DIRECTION_CLASSES


def _returns_to_directions(returns: np.ndarray) -> List[str]:
    """Classifies continuous percentage returns into BULLISH, NEUTRAL, BEARISH."""
    labels = []
    for r in returns:
        if r > BULLISH_THRESHOLD:
            labels.append("BULLISH")
        elif r < BEARISH_THRESHOLD:
            labels.append("BEARISH")
        else:
            labels.append("NEUTRAL")
    return labels


def calculate_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, Any]:
    """
    Computes standard regression metrics: MAE, MSE, RMSE, R².
    """
    y_true = np.asarray(y_true, dtype=np.float64)
    y_pred = np.asarray(y_pred, dtype=np.float64)

    if len(y_true) == 0:
        return {"sample_count": 0, "mae": 0.0, "mse": 0.0, "rmse": 0.0, "r2_score": 0.0}

    mae = float(mean_absolute_error(y_true, y_pred))
    mse = float(mean_squared_error(y_true, y_pred))
    rmse = float(np.sqrt(mse))
    r2 = float(r2_score(y_true, y_pred))

    return {
        "sample_count": len(y_true),
        "mae": round(mae, 6),
        "mse": round(mse, 6),
        "rmse": round(rmse, 6),
        "r2_score": round(r2, 4),
        "r2_interpretation": (
            "Positive explained variance"
            if r2 >= 0
            else "Negative R² indicates out-of-sample predictions are more volatile than historical mean"
        ),
    }


def calculate_direction_metrics(y_true_returns: np.ndarray, y_pred_returns: np.ndarray) -> Dict[str, Any]:
    """
    Derives market-direction classification metrics from predicted vs actual returns.

    Thresholds:
      BULLISH: > +0.5% (+0.005)
      BEARISH: < -0.5% (-0.005)
      NEUTRAL: between -0.5% and +0.5%

    Computes:
      - Raw sign-based directional accuracy
      - 3-class Accuracy, Macro Precision/Recall/F1, Weighted Precision/Recall/F1
      - 3x3 Confusion Matrix
      - Per-class metrics
    """
    y_true = np.asarray(y_true_returns, dtype=np.float64)
    y_pred = np.asarray(y_pred_returns, dtype=np.float64)

    if len(y_true) == 0:
        return {"sample_count": 0, "accuracy": 0.0}

    # 1. Binary sign directional accuracy
    sign_true = np.sign(y_true)
    sign_pred = np.sign(y_pred)
    dir_matches = int(np.sum(sign_true == sign_pred))
    dir_acc_pct = round(float((dir_matches / len(y_true)) * 100), 2)

    # 2. 3-class direction labels
    true_labels = _returns_to_directions(y_true)
    pred_labels = _returns_to_directions(y_pred)

    acc = float(accuracy_score(true_labels, pred_labels))

    # Macro & Weighted metrics (zero_division=0 to handle unrepresented classes)
    macro_prec, macro_rec, macro_f1, _ = precision_recall_fscore_support(
        true_labels, pred_labels, labels=DIRECTION_CLASSES, average="macro", zero_division=0
    )
    weighted_prec, weighted_rec, weighted_f1, _ = precision_recall_fscore_support(
        true_labels, pred_labels, labels=DIRECTION_CLASSES, average="weighted", zero_division=0
    )

    # Per-class metrics
    per_class_prec, per_class_rec, per_class_f1, per_class_supp = precision_recall_fscore_support(
        true_labels, pred_labels, labels=DIRECTION_CLASSES, average=None, zero_division=0
    )

    per_class_dict = {}
    for i, cls in enumerate(DIRECTION_CLASSES):
        per_class_dict[cls] = {
            "precision": round(float(per_class_prec[i]), 4),
            "recall": round(float(per_class_rec[i]), 4),
            "f1_score": round(float(per_class_f1[i]), 4),
            "support": int(per_class_supp[i]),
        }

    # 3x3 Confusion Matrix
    cm = confusion_matrix(true_labels, pred_labels, labels=DIRECTION_CLASSES)

    return {
        "note": "Classification metrics derived from Return predictions using ±0.5% thresholds. NOT regression accuracy.",
        "sample_count": len(y_true),
        "directional_accuracy_pct": dir_acc_pct,
        "classification_accuracy": round(acc, 4),
        "macro_precision": round(float(macro_prec), 4),
        "macro_recall": round(float(macro_rec), 4),
        "macro_f1": round(float(macro_f1), 4),
        "weighted_precision": round(float(weighted_prec), 4),
        "weighted_recall": round(float(weighted_rec), 4),
        "weighted_f1": round(float(weighted_f1), 4),
        "per_class": per_class_dict,
        "confusion_matrix": {
            "labels": DIRECTION_CLASSES,
            "matrix": cm.tolist(),
            "description": "Rows = Actual direction, Columns = Predicted direction",
        },
    }


def calculate_naive_baseline(
    y_true_close: np.ndarray,
    y_true_return: np.ndarray,
    reference_close: np.ndarray,
) -> Dict[str, Any]:
    """
    Computes metrics for a naive market baseline:
    - Naive predicted close = reference close (no price change)
    - Naive predicted return = 0.0 (Neutral, 0% change)
    """
    y_true_close = np.asarray(y_true_close, dtype=np.float64)
    y_true_return = np.asarray(y_true_return, dtype=np.float64)
    naive_close = np.asarray(reference_close, dtype=np.float64)
    naive_return = np.zeros_like(y_true_return)

    close_metrics = calculate_regression_metrics(y_true_close, naive_close)
    return_metrics = calculate_regression_metrics(y_true_return, naive_return)
    direction_metrics = calculate_direction_metrics(y_true_return, naive_return)

    return {
        "description": "Naive Baseline: Next_Close = Reference_Close, Next_Return = 0.0",
        "close_metrics": close_metrics,
        "return_metrics": return_metrics,
        "direction_metrics": direction_metrics,
    }

