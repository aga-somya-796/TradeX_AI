"""
TradeX AI - LSTM Model Evaluation Engine
Part 8: Evaluates PyTorch LSTM on Train, Validation, and Test splits.
Computes full regression, classification, confusion matrix, and naive baseline comparison.
"""

import torch
import numpy as np
from typing import Dict, Any, List, Tuple, Optional
from lstm_module.model import StockDualLSTM
from lstm_module.metrics import (
    calculate_regression_metrics,
    calculate_direction_metrics,
    calculate_naive_baseline,
)


def run_model_inference(
    model: StockDualLSTM,
    sequences: np.ndarray,
    device: torch.device,
    batch_size: int = 64,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Runs batch inference through the PyTorch LSTM.
    Returns:
        pred_close:  np.ndarray of shape (N,)
        pred_return: np.ndarray of shape (N,)
    """
    model.eval()
    all_close = []
    all_return = []

    with torch.no_grad():
        for i in range(0, len(sequences), batch_size):
            batch = torch.tensor(sequences[i : i + batch_size], dtype=torch.float32, device=device)
            p_c, p_r = model(batch)
            all_close.append(p_c.cpu().numpy().flatten())
            all_return.append(p_r.cpu().numpy().flatten())

    if all_close:
        pred_close = np.concatenate(all_close, axis=0)
        pred_return = np.concatenate(all_return, axis=0)
    else:
        pred_close = np.array([])
        pred_return = np.array([])

    return pred_close, pred_return


def evaluate_lstm_splits(
    model: StockDualLSTM,
    train_seqs: np.ndarray,
    train_close: np.ndarray,
    train_return: np.ndarray,
    val_seqs: np.ndarray,
    val_close: np.ndarray,
    val_return: np.ndarray,
    test_seqs: np.ndarray,
    test_close: np.ndarray,
    test_return: np.ndarray,
    device: torch.device,
    reference_close_test: Optional[np.ndarray] = None,
) -> Dict[str, Any]:
    """
    Evaluates LSTM predictions across Train, Validation, and Test splits.
    Also produces Naive Baseline comparisons for the test set.
    """
    # ─── 1. Inference on all splits ───────────────────────────────────────
    tr_pred_close, tr_pred_return = run_model_inference(model, train_seqs, device)
    val_pred_close, val_pred_return = run_model_inference(model, val_seqs, device)
    test_pred_close, test_pred_return = run_model_inference(model, test_seqs, device)

    # ─── 2. Regression metrics ────────────────────────────────────────────
    close_train_metrics = calculate_regression_metrics(train_close, tr_pred_close)
    close_val_metrics = calculate_regression_metrics(val_close, val_pred_close)
    close_test_metrics = calculate_regression_metrics(test_close, test_pred_close)

    return_train_metrics = calculate_regression_metrics(train_return, tr_pred_return)
    return_val_metrics = calculate_regression_metrics(val_return, val_pred_return)
    return_test_metrics = calculate_regression_metrics(test_return, test_pred_return)

    # ─── 3. Direction classification metrics ──────────────────────────────
    cls_train_metrics = calculate_direction_metrics(train_return, tr_pred_return)
    cls_val_metrics = calculate_direction_metrics(val_return, val_pred_return)
    cls_test_metrics = calculate_direction_metrics(test_return, test_pred_return)

    # ─── 4. Naive Baseline on test split ──────────────────────────────────
    if reference_close_test is not None and len(reference_close_test) == len(test_close):
        naive_baseline = calculate_naive_baseline(test_close, test_return, reference_close_test)
    else:
        # Fallback: use actual close shifted by -1 as reference if not explicitly supplied
        ref_fallback = np.roll(test_close, 1)
        ref_fallback[0] = test_close[0]
        naive_baseline = calculate_naive_baseline(test_close, test_return, ref_fallback)

    return {
        "models": {
            "close_model": {
                "target": "Next_Period_Close",
                "units": "USD ($)",
                "train_metrics": close_train_metrics,
                "validation_metrics": close_val_metrics,
                "test_metrics": close_test_metrics,
            },
            "return_model": {
                "target": "Next_Period_Return",
                "units": "Percentage Decimal",
                "train_metrics": return_train_metrics,
                "validation_metrics": return_val_metrics,
                "test_metrics": return_test_metrics,
            },
        },
        "direction_classification": {
            "train": cls_train_metrics,
            "val": cls_val_metrics,
            "test": cls_test_metrics,
        },
        "naive_baseline_test": naive_baseline,
        "raw_predictions": {
            "val_pred_return": val_pred_return,
            "val_true_return": val_return,
            "val_pred_close": val_pred_close,
            "val_true_close": val_close,
            "test_pred_return": test_pred_return,
            "test_true_return": test_return,
            "test_pred_close": test_pred_close,
            "test_true_close": test_close,
        },
    }
