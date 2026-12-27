"""
TradeX AI - XGBoost Model Evaluation
Part 7 Enhancement: Full regression + classification metrics for Train / Val / Test splits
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


# ─── Direction Classification ─────────────────────────────────────────────────
DIRECTION_CLASSES = ["BULLISH", "NEUTRAL", "BEARISH"]
BULLISH_THRESHOLD = 0.005   # +0.5 %
BEARISH_THRESHOLD = -0.005  # -0.5 %


def _returns_to_directions(returns: np.ndarray) -> List[str]:
    """Map continuous return values to BULLISH / NEUTRAL / BEARISH labels."""
    labels = []
    for r in returns:
        if r > BULLISH_THRESHOLD:
            labels.append("BULLISH")
        elif r < BEARISH_THRESHOLD:
            labels.append("BEARISH")
        else:
            labels.append("NEUTRAL")
    return labels


def calculate_classification_metrics(
    y_true_returns: np.ndarray,
    y_pred_returns: np.ndarray,
) -> Dict[str, Any]:
    """
    Derive market-direction classification metrics from regression return predictions.

    NOTE: These are classification metrics derived from the *Return* regression model only.
    They are NOT accuracy metrics of the Close-price model.

    Thresholds:
      BULLISH  : predicted return > +0.5 %
      BEARISH  : predicted return < -0.5 %
      NEUTRAL  : between thresholds (inclusive)

    Returns: accuracy, per-class and macro/weighted precision, recall, F1,
             3x3 confusion matrix, and class counts.
    """
    y_true_returns = np.asarray(y_true_returns, dtype=np.float64)
    y_pred_returns = np.asarray(y_pred_returns, dtype=np.float64)

    y_true_cls = _returns_to_directions(y_true_returns)
    y_pred_cls = _returns_to_directions(y_pred_returns)

    accuracy = float(accuracy_score(y_true_cls, y_pred_cls))

    # Macro metrics
    macro_prec, macro_rec, macro_f1, _ = precision_recall_fscore_support(
        y_true_cls, y_pred_cls,
        labels=DIRECTION_CLASSES,
        average="macro",
        zero_division=0,
    )

    # Weighted metrics
    weighted_prec, weighted_rec, weighted_f1, _ = precision_recall_fscore_support(
        y_true_cls, y_pred_cls,
        labels=DIRECTION_CLASSES,
        average="weighted",
        zero_division=0,
    )

    # Per-class metrics
    per_class_prec, per_class_rec, per_class_f1, per_class_support = precision_recall_fscore_support(
        y_true_cls, y_pred_cls,
        labels=DIRECTION_CLASSES,
        average=None,
        zero_division=0,
    )

    per_class = {}
    for i, cls in enumerate(DIRECTION_CLASSES):
        per_class[cls] = {
            "precision": round(float(per_class_prec[i]), 4),
            "recall":    round(float(per_class_rec[i]), 4),
            "f1_score":  round(float(per_class_f1[i]), 4),
            "support":   int(per_class_support[i]),
        }

    # 3x3 Confusion matrix  rows = Actual, cols = Predicted  [BULLISH, NEUTRAL, BEARISH]
    cm = confusion_matrix(y_true_cls, y_pred_cls, labels=DIRECTION_CLASSES)

    # Class distribution in actuals
    from collections import Counter
    actual_counts = Counter(y_true_cls)
    pred_counts   = Counter(y_pred_cls)

    return {
        "note": (
            "Classification metrics derived from Next_Period_Return regression predictions "
            "using ±0.5% thresholds. NOT regression accuracy metrics."
        ),
        "thresholds": {
            "bullish": "> +0.5 % (> 0.005)",
            "bearish": "< -0.5 % (< -0.005)",
            "neutral": "between -0.5 % and +0.5 %",
        },
        "total_samples": len(y_true_returns),
        "accuracy": round(accuracy, 4),
        "macro_precision":    round(float(macro_prec), 4),
        "macro_recall":       round(float(macro_rec), 4),
        "macro_f1":           round(float(macro_f1), 4),
        "weighted_precision": round(float(weighted_prec), 4),
        "weighted_recall":    round(float(weighted_rec), 4),
        "weighted_f1":        round(float(weighted_f1), 4),
        "per_class": per_class,
        "confusion_matrix": {
            "labels":  DIRECTION_CLASSES,
            "matrix":  cm.tolist(),
            "description": "Rows = Actual direction, Columns = Predicted direction",
        },
        "actual_class_distribution":    dict(actual_counts),
        "predicted_class_distribution": dict(pred_counts),
    }


# ─── Regression Metrics ───────────────────────────────────────────────────────

def evaluate_predictions(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    is_return_target: bool = False,
) -> Dict[str, Any]:
    """
    Computes regression metrics (MAE, MSE, RMSE, R²) for a single split.
    Also computes raw directional accuracy if is_return_target=True.

    NOTE: directional_accuracy_pct is sign-based only.
          For full BULLISH / NEUTRAL / BEARISH classification metrics,
          use calculate_classification_metrics() separately.
    """
    y_true = np.asarray(y_true, dtype=np.float64)
    y_pred = np.asarray(y_pred, dtype=np.float64)

    mae  = float(mean_absolute_error(y_true, y_pred))
    mse  = float(mean_squared_error(y_true, y_pred))
    rmse = float(np.sqrt(mse))
    r2   = float(r2_score(y_true, y_pred))

    report: Dict[str, Any] = {
        "sample_count": len(y_true),
        "mae":          round(mae,  6),
        "mse":          round(mse,  6),
        "rmse":         round(rmse, 6),
        "r2_score":     round(r2,   4),
        "r2_interpretation": (
            "Positive explained variance"
            if r2 >= 0
            else "Negative R² — out-of-sample predictions more volatile than historical mean"
        ),
    }

    if is_return_target:
        actual_dir = np.sign(y_true)
        pred_dir   = np.sign(y_pred)
        matches    = int(np.sum(actual_dir == pred_dir))
        dir_acc    = float((matches / len(y_true)) * 100) if len(y_true) > 0 else 0.0
        report["directional_accuracy_pct"]        = round(dir_acc, 2)
        report["correct_directional_predictions"] = matches
        report["total_directional_predictions"]   = len(y_true)

    return report


# ─── Comprehensive Evaluation Report ─────────────────────────────────────────

def build_evaluation_report(
    symbol: str,
    # Regression metrics per split
    close_train_metrics: dict,
    close_val_metrics:   dict,
    close_test_metrics:  dict,
    return_train_metrics: dict,
    return_val_metrics:   dict,
    return_test_metrics:  dict,
    # Classification metrics per split
    cls_train_metrics: dict,
    cls_val_metrics:   dict,
    cls_test_metrics:  dict,
    # Feature importance
    close_features: dict,
    return_features: dict,
    # Context
    date_ranges: dict,
    device_info: dict,
    training_start_time: str,
    training_end_time:   str,
    training_duration_seconds: float,
    train_samples: int,
    val_samples:   int,
    test_samples:  int,
    feature_names: list,
    preprocessing_version: str = "6.0",
    model_version: str = "1.0.0",
) -> Dict[str, Any]:
    """
    Assembles a comprehensive JSON evaluation report.

    Contains:
    - Regression metrics (MAE, MSE, RMSE, R²) on Train / Validation / Test
    - Classification metrics (Accuracy, Precision, Recall, F1, Confusion Matrix)
      on Train / Validation / Test  [derived from Return model predictions]
    - Feature importance rankings for Close and Return models
    - Training metadata (timestamps, device, sample counts, feature list)
    """
    return {
        "symbol":  symbol.upper(),
        "report_version": "2.0",
        "model_version":  model_version,
        "preprocessing_version": preprocessing_version,

        # Training timing
        "training_start_time":     training_start_time,
        "training_end_time":       training_end_time,
        "training_duration_seconds": round(training_duration_seconds, 2),

        # Hardware
        "device_used": device_info.get("selected_device", "cpu"),
        "gpu_details": device_info.get("gpu_name"),

        # Dataset info
        "date_ranges":    date_ranges,
        "sample_counts": {
            "train": train_samples,
            "val":   val_samples,
            "test":  test_samples,
            "total": train_samples + val_samples + test_samples,
        },
        "n_features":    len(feature_names),
        "feature_names": feature_names,

        # Model-level details
        "models": {
            "close_model": {
                "target":      "Next_Period_Close",
                "units":       "USD ($)",
                "model_type":  "XGBoost Regressor",
                "train_metrics":      close_train_metrics,
                "validation_metrics": close_val_metrics,
                "test_metrics":       close_test_metrics,
                "top_10_features":    close_features.get("top_10", []),
            },
            "return_model": {
                "target":     "Next_Period_Return",
                "units":      "Decimal (0.01 = 1 %)",
                "model_type": "XGBoost Regressor",
                "train_metrics":      return_train_metrics,
                "validation_metrics": return_val_metrics,
                "test_metrics":       return_test_metrics,
                "top_10_features":    return_features.get("top_10", []),
            },
        },

        # Direction classification (derived from Return model)
        "direction_classification": {
            "note": (
                "Derived from Next_Period_Return regression predictions. "
                "BULLISH > +0.5%, BEARISH < -0.5%, NEUTRAL in between."
            ),
            "train": cls_train_metrics,
            "val":   cls_val_metrics,
            "test":  cls_test_metrics,
        },
    }
