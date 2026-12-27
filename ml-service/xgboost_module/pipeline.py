"""
TradeX AI - XGBoost End-to-End Training Pipeline
Part 7 Enhancement: Full train/val/test regression + classification metrics,
training timestamps, sample counts, and feature list.
"""

import os
import sys
import argparse
import logging
from datetime import datetime, timezone
from typing import Dict, Any

# Ensure ml-service root is on path when invoked as CLI
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from xgboost_module.config import MODEL_VERSION
from xgboost_module.dataset_loader import load_and_validate_dataset
from xgboost_module.train_model import train_models_for_dataset
from xgboost_module.feature_selector import extract_feature_importance
from xgboost_module.evaluate_model import (
    evaluate_predictions,
    calculate_classification_metrics,
    build_evaluation_report,
)
from xgboost_module.model_manager import save_models_atomically
from xgboost_module.device_manager import get_device_info

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def train_xgboost_pipeline(symbol: str, train_params: dict = None) -> Dict[str, Any]:
    """
    Executes the complete XGBoost training and evaluation pipeline for a stock symbol.

    Steps:
    1. Ingest and validate Part 6 datasets (train, val, test, inference).
    2. Train Close and Return regression models (with GPU acceleration and CPU fallback).
    3. Evaluate on TRAIN, VALIDATION, and TEST splits (regression + classification).
    4. Extract feature importance rankings.
    5. Construct comprehensive metadata and evaluation report (v2.0).
    6. Save models natively in JSON format.
    """
    clean_symbol = symbol.strip().upper()
    logger.info(f"[Pipeline] Starting XGBoost training pipeline for {clean_symbol}...")

    # ── Step 1: Load and validate dataset ────────────────────────────────────
    dataset_dict = load_and_validate_dataset(clean_symbol)
    feature_cols = dataset_dict["feature_columns"]
    logger.info(f"[Pipeline] {clean_symbol} dataset validated ({len(feature_cols)} features).")

    # ── Step 2: Train models (Close & Return) ─────────────────────────────────
    training_start = datetime.now(timezone.utc)
    training_res   = train_models_for_dataset(dataset_dict, train_params)
    training_end   = datetime.now(timezone.utc)

    close_model  = training_res["close_model"]
    return_model = training_res["return_model"]
    overall_device = training_res["overall_device"]
    gpu_details    = training_res["gpu_details"]

    training_duration = (training_end - training_start).total_seconds()

    # ── Step 3: Evaluate on all three splits ──────────────────────────────────
    X_train = dataset_dict["X_train"]
    X_val   = dataset_dict["X_val"]
    X_test  = dataset_dict["X_test"]

    y_train_close  = dataset_dict["y_train_close"]
    y_train_return = dataset_dict["y_train_return"]
    y_val_close    = dataset_dict["y_val_close"]
    y_val_return   = dataset_dict["y_val_return"]
    y_test_close   = dataset_dict["y_test_close"]
    y_test_return  = dataset_dict["y_test_return"]

    # Regression predictions
    close_train_preds  = close_model.predict(X_train)
    close_val_preds    = close_model.predict(X_val)
    close_test_preds   = close_model.predict(X_test)

    return_train_preds = return_model.predict(X_train)
    return_val_preds   = return_model.predict(X_val)
    return_test_preds  = return_model.predict(X_test)

    # Regression metrics
    close_train_metrics  = evaluate_predictions(y_train_close,  close_train_preds,  is_return_target=False)
    close_val_metrics    = evaluate_predictions(y_val_close,    close_val_preds,    is_return_target=False)
    close_test_metrics   = evaluate_predictions(y_test_close,   close_test_preds,   is_return_target=False)

    return_train_metrics = evaluate_predictions(y_train_return, return_train_preds, is_return_target=True)
    return_val_metrics   = evaluate_predictions(y_val_return,   return_val_preds,   is_return_target=True)
    return_test_metrics  = evaluate_predictions(y_test_return,  return_test_preds,  is_return_target=True)

    # Classification metrics (derived from Return model, per split)
    cls_train = calculate_classification_metrics(y_train_return, return_train_preds)
    cls_val   = calculate_classification_metrics(y_val_return,   return_val_preds)
    cls_test  = calculate_classification_metrics(y_test_return,  return_test_preds)

    logger.info(
        f"[Pipeline] {clean_symbol} – Test Regression: "
        f"Close RMSE={close_test_metrics['rmse']}, "
        f"Return dir_acc={return_test_metrics['directional_accuracy_pct']}%"
    )
    logger.info(
        f"[Pipeline] {clean_symbol} – Test Classification: "
        f"Acc={cls_test['accuracy']}, Macro-F1={cls_test['macro_f1']}"
    )

    # ── Step 4: Extract feature importance ────────────────────────────────────
    close_feat_imp  = extract_feature_importance(close_model,  feature_cols)
    return_feat_imp = extract_feature_importance(return_model, feature_cols)

    # ── Step 5: Assemble comprehensive evaluation report ──────────────────────
    eval_report = build_evaluation_report(
        symbol=clean_symbol,
        close_train_metrics=close_train_metrics,
        close_val_metrics=close_val_metrics,
        close_test_metrics=close_test_metrics,
        return_train_metrics=return_train_metrics,
        return_val_metrics=return_val_metrics,
        return_test_metrics=return_test_metrics,
        cls_train_metrics=cls_train,
        cls_val_metrics=cls_val,
        cls_test_metrics=cls_test,
        close_features=close_feat_imp,
        return_features=return_feat_imp,
        date_ranges=dataset_dict["date_ranges"],
        device_info={"selected_device": overall_device, "gpu_name": gpu_details},
        training_start_time=training_start.isoformat(),
        training_end_time=training_end.isoformat(),
        training_duration_seconds=training_duration,
        train_samples=int(X_train.shape[0]),
        val_samples=int(X_val.shape[0]),
        test_samples=int(X_test.shape[0]),
        feature_names=feature_cols,
        preprocessing_version="6.0",
        model_version=MODEL_VERSION,
    )

    now_utc     = datetime.now(timezone.utc).isoformat()
    device_info = get_device_info()

    # ── Step 6: Build metadata ────────────────────────────────────────────────
    metadata = {
        "symbol":      clean_symbol,
        "model_type":  "XGBoost Regressor (Dual Close & Return)",
        "model_version": MODEL_VERSION,
        "training_timestamp": now_utc,
        "training_start_time": training_start.isoformat(),
        "training_end_time":   training_end.isoformat(),
        "training_duration_seconds": round(training_duration, 2),
        "xgboost_version": device_info.get("xgboost_version"),
        "actual_training_device": overall_device,
        "gpu_details": gpu_details,
        "feature_columns": feature_cols,
        "n_features":      len(feature_cols),
        "target_columns":  ["Next_Period_Close", "Next_Period_Return"],
        "hyperparameters": training_res["params"],
        "row_counts":      dataset_dict["row_counts"],
        "date_ranges":     dataset_dict["date_ranges"],
        "sample_counts": {
            "train": int(X_train.shape[0]),
            "val":   int(X_val.shape[0]),
            "test":  int(X_test.shape[0]),
        },
        # Summary metrics in metadata (full details in evaluation_report)
        "validation_metrics": {
            "close_rmse":       close_val_metrics["rmse"],
            "close_r2":         close_val_metrics["r2_score"],
            "return_rmse":      return_val_metrics["rmse"],
            "return_dir_acc_pct": return_val_metrics["directional_accuracy_pct"],
            "cls_accuracy":     cls_val["accuracy"],
            "cls_macro_f1":     cls_val["macro_f1"],
        },
        "test_metrics": {
            "close_rmse":       close_test_metrics["rmse"],
            "close_r2":         close_test_metrics["r2_score"],
            "return_rmse":      return_test_metrics["rmse"],
            "return_dir_acc_pct": return_test_metrics["directional_accuracy_pct"],
            "cls_accuracy":     cls_test["accuracy"],
            "cls_macro_f1":     cls_test["macro_f1"],
        },
        "status": "ready",
    }

    # ── Step 7: Atomic persistence ─────────────────────────────────────────────
    saved_path = save_models_atomically(
        symbol=clean_symbol,
        close_model=close_model,
        return_model=return_model,
        metadata=metadata,
        evaluation_report=eval_report,
    )

    logger.info(
        f"[Pipeline] Training complete for {clean_symbol} on {overall_device.upper()}! "
        f"Close test RMSE: {close_test_metrics['rmse']}, "
        f"Direction classification accuracy: {cls_test['accuracy']*100:.1f}%"
    )

    return {
        "symbol":          clean_symbol,
        "device":          overall_device,
        "gpu_details":     gpu_details,
        "saved_path":      saved_path,
        "metadata":        metadata,
        "evaluation_report": eval_report,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="TradeX AI XGBoost Training Pipeline")
    parser.add_argument("--symbol", type=str, required=True, help="Stock symbol (e.g. AAPL)")
    args = parser.parse_args()
    res = train_xgboost_pipeline(args.symbol)
    print(f"\nTraining Successful for {res['symbol']} on {res['device'].upper()}")
    print(f"Artifacts saved to: {res['saved_path']}")
