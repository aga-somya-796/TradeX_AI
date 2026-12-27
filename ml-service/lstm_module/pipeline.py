"""
TradeX AI - PyTorch LSTM End-to-End Training Pipeline
Part 8: Dataset ingestion, sequence windowing, training with early stopping,
multi-split evaluation, naive baseline comparison, and atomic artifact persistence.
"""

import os
import sys
import argparse
import logging
import numpy as np
from datetime import datetime, timezone
from typing import Dict, Any, Optional, Callable

# Ensure ml-service root is on path when invoked as CLI
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from lstm_module.config import (
    DEFAULT_SEQUENCE_LENGTH,
    DEFAULT_HIDDEN_DIM_1,
    DEFAULT_HIDDEN_DIM_2,
    DEFAULT_FC_DIM,
    DEFAULT_DROPOUT,
    MODEL_VERSION,
    PREPROCESSING_VERSION,
    TARGET_CLOSE,
    TARGET_RETURN,
)
from lstm_module.device_manager import get_device, get_device_info
from lstm_module.dataset_loader import load_lstm_dataset
from lstm_module.sequence_builder import build_sequences_for_split
from lstm_module.model import StockDualLSTM
from lstm_module.train_model import train_lstm_network
from lstm_module.evaluate_model import evaluate_lstm_splits
from lstm_module.model_manager import save_lstm_artifacts_atomically

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def train_lstm_pipeline(
    symbol: str,
    interval: str = "1d",
    train_params: Optional[Dict[str, Any]] = None,
    progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
) -> Dict[str, Any]:
    """
    Executes the end-to-end PyTorch LSTM training and evaluation pipeline for a stock symbol and frequency.
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()

    if clean_interval not in ["1d", "1wk"]:
        raise ValueError(f"Unsupported interval '{clean_interval}'. Allowed: '1d', '1wk'.")

    logger.info(f"[LSTMPipeline] Starting PyTorch LSTM pipeline for {clean_symbol} ({clean_interval})...")

    # ── Step 1: Load and validate dataset ────────────────────────────────────
    dataset = load_lstm_dataset(clean_symbol, clean_interval)
    feature_cols = dataset["feature_columns"]
    train_df = dataset["train_df"]
    val_df = dataset["val_df"]
    test_df = dataset["test_df"]
    meta = dataset["metadata"]

    params = train_params or {}
    seq_length = int(params.get("sequence_length", DEFAULT_SEQUENCE_LENGTH))
    hidden_dim_1 = int(params.get("hidden_dim_1", DEFAULT_HIDDEN_DIM_1))
    hidden_dim_2 = int(params.get("hidden_dim_2", DEFAULT_HIDDEN_DIM_2))
    fc_dim = int(params.get("fc_dim", DEFAULT_FC_DIM))
    dropout = float(params.get("dropout", DEFAULT_DROPOUT))

    logger.info(f"[LSTMPipeline] Dataset loaded: {len(train_df)} train, {len(val_df)} val, {len(test_df)} test.")

    # ── Step 2: Build non-leaking sequences ──────────────────────────────────
    # Training split: strictly within train_df
    tr_seqs, tr_close, tr_return, tr_dates = build_sequences_for_split(
        train_df, feature_cols, seq_length=seq_length, context_df=None
    )

    # Validation split: uses tail of train_df strictly as lookback context
    val_seqs, val_close, val_return, val_dates = build_sequences_for_split(
        val_df, feature_cols, seq_length=seq_length, context_df=train_df
    )

    # Test split: uses tail of val_df strictly as lookback context
    test_seqs, test_close, test_return, test_dates = build_sequences_for_split(
        test_df, feature_cols, seq_length=seq_length, context_df=val_df
    )

    logger.info(
        f"[LSTMPipeline] Sequences built (L={seq_length}): "
        f"train={len(tr_seqs)}, val={len(val_seqs)}, test={len(test_seqs)}."
    )

    # Reference close for test set (for naive baseline calculation):
    # For each test sequence, the reference close is Close of the last sequence step (t)
    close_idx = feature_cols.index("Close") if "Close" in feature_cols else 0
    # Note: feature_data in test_df is scaled, so get original Close from test_df
    # We construct unscaled reference close matching each sequence's end date:
    date_to_close = dict(zip(test_df["Date"].astype(str), test_df["Close"]))
    if "Date" in val_df.columns:
        date_to_close.update(dict(zip(val_df["Date"].astype(str), val_df["Close"])))

    ref_close_test = np.array([date_to_close.get(d, test_close[i]) for i, d in enumerate(test_dates)], dtype=np.float32)

    # ── Step 3: Hardware device detection ────────────────────────────────────
    device = get_device()
    device_info = get_device_info()

    # ── Step 4: Model initialization ─────────────────────────────────────────
    model = StockDualLSTM(
        input_dim=len(feature_cols),
        hidden_dim_1=hidden_dim_1,
        hidden_dim_2=hidden_dim_2,
        fc_dim=fc_dim,
        dropout=dropout,
    )

    # ── Step 5: Train network ────────────────────────────────────────────────
    training_start = datetime.now(timezone.utc)
    train_res = train_lstm_network(
        model=model,
        train_sequences=tr_seqs,
        train_close=tr_close,
        train_return=tr_return,
        val_sequences=val_seqs,
        val_close=val_close,
        val_return=val_return,
        device=device,
        hyperparams=params,
        progress_callback=progress_callback,
    )
    training_end = datetime.now(timezone.utc)
    training_duration = train_res["training_duration"]

    trained_model = train_res["model"]

    # ── Step 6: Multi-split evaluation ───────────────────────────────────────
    eval_results = evaluate_lstm_splits(
        model=trained_model,
        train_seqs=tr_seqs,
        train_close=tr_close,
        train_return=tr_return,
        val_seqs=val_seqs,
        val_close=val_close,
        val_return=val_return,
        test_seqs=test_seqs,
        test_close=test_close,
        test_return=test_return,
        device=device,
        reference_close_test=ref_close_test,
    )

    close_val = eval_results["models"]["close_model"]["validation_metrics"]
    close_test = eval_results["models"]["close_model"]["test_metrics"]
    return_val = eval_results["models"]["return_model"]["validation_metrics"]
    return_test = eval_results["models"]["return_model"]["test_metrics"]
    cls_val = eval_results["direction_classification"]["val"]
    cls_test = eval_results["direction_classification"]["test"]

    logger.info(
        f"[LSTMPipeline] {clean_symbol}/{clean_interval} – Test Regression: "
        f"Close RMSE={close_test['rmse']}, Return dir_acc={cls_test['directional_accuracy_pct']}%"
    )

    # ── Step 7: Build evaluation report & metadata ───────────────────────────
    evaluation_report = {
        "symbol": clean_symbol,
        "interval": clean_interval,
        "report_version": "1.0",
        "model_type": "PyTorch StockDualLSTM",
        "model_version": MODEL_VERSION,
        "preprocessing_version": PREPROCESSING_VERSION,
        "training_start_time": training_start.isoformat(),
        "training_end_time": training_end.isoformat(),
        "training_duration_seconds": training_duration,
        "device_used": device_info["selected_device"],
        "gpu_details": device_info["gpu_name"],
        "sample_counts": {
            "train": len(tr_seqs),
            "val": len(val_seqs),
            "test": len(test_seqs),
            "total": len(tr_seqs) + len(val_seqs) + len(test_seqs),
        },
        "sequence_length": seq_length,
        "n_features": len(feature_cols),
        "feature_names": feature_cols,
        "date_ranges": dataset["date_ranges"],
        "models": eval_results["models"],
        "direction_classification": eval_results["direction_classification"],
        "naive_baseline_test": eval_results["naive_baseline_test"],
    }

    metadata = {
        "symbol": clean_symbol,
        "interval": clean_interval,
        "model_type": "PyTorch StockDualLSTM",
        "model_version": MODEL_VERSION,
        "training_timestamp": training_end.isoformat(),
        "training_start_time": training_start.isoformat(),
        "training_end_time": training_end.isoformat(),
        "training_duration_seconds": training_duration,
        "torch_version": device_info["torch_version"],
        "actual_training_device": device_info["selected_device"],
        "gpu_details": device_info["gpu_name"],
        "sequence_length": seq_length,
        "feature_columns": feature_cols,
        "n_features": len(feature_cols),
        "target_columns": [TARGET_CLOSE, TARGET_RETURN],
        "model_architecture": trained_model.get_config(),
        "hyperparameters": train_res["hyperparameters"],
        "best_epoch": train_res["best_epoch"],
        "best_val_loss": train_res["best_val_loss"],
        "total_epochs_trained": train_res["total_epochs_trained"],
        "sample_counts": evaluation_report["sample_counts"],
        "date_ranges": dataset["date_ranges"],
        "validation_metrics": {
            "close_rmse": close_val["rmse"],
            "close_r2": close_val["r2_score"],
            "return_rmse": return_val["rmse"],
            "return_dir_acc_pct": cls_val["directional_accuracy_pct"],
            "cls_accuracy": cls_val["classification_accuracy"],
            "cls_macro_f1": cls_val["macro_f1"],
        },
        "test_metrics": {
            "close_rmse": close_test["rmse"],
            "close_r2": close_test["r2_score"],
            "return_rmse": return_test["rmse"],
            "return_dir_acc_pct": cls_test["directional_accuracy_pct"],
            "cls_accuracy": cls_test["classification_accuracy"],
            "cls_macro_f1": cls_test["macro_f1"],
        },
        "status": "ready",
    }

    # ── Step 8: Atomic saving ────────────────────────────────────────────────
    saved_path = save_lstm_artifacts_atomically(
        symbol=clean_symbol,
        interval=clean_interval,
        model=trained_model,
        metadata=metadata,
        evaluation_report=evaluation_report,
        training_history=train_res["history"],
    )

    logger.info(f"[LSTMPipeline] LSTM training successfully completed for {clean_symbol}/{clean_interval}!")

    return {
        "status": "success",
        "symbol": clean_symbol,
        "interval": clean_interval,
        "device": device_info["selected_device"],
        "gpu_details": device_info["gpu_name"],
        "saved_path": saved_path,
        "metadata": metadata,
        "evaluation_report": evaluation_report,
        "training_history": train_res["history"],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="TradeX AI PyTorch LSTM Training Pipeline")
    parser.add_argument("--symbol", type=str, required=True, help="Stock symbol, e.g. AAPL")
    parser.add_argument("--interval", type=str, default="1d", help="Interval: 1d or 1wk (default: 1d)")
    parser.add_argument("--epochs", type=int, default=50, help="Max training epochs (default: 50)")
    args = parser.parse_args()

    res = train_lstm_pipeline(args.symbol, interval=args.interval, train_params={"epochs": args.epochs})
    print(f"\nTraining Successful for {res['symbol']} ({res['interval']}) on {res['device'].upper()}")
    print(f"Artifacts saved to: {res['saved_path']}")

