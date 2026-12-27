"""
TradeX AI - XGBoost Model Trainer
Part 7: Trains Close and Return models with GPU acceleration and automatic CPU fallback
"""

import time
import logging
import xgboost as xgb
from typing import Dict, Any, Tuple
from xgboost_module.config import DEFAULT_TRAIN_PARAMS
from xgboost_module.device_manager import get_device_info

logger = logging.getLogger(__name__)


def fit_single_model(
    X_train,
    y_train,
    X_val,
    y_val,
    target_name: str,
    params: dict = None,
    preferred_device: str = "cuda",
) -> Tuple[xgb.XGBRegressor, str, float]:
    """
    Fits an XGBoost regressor using early stopping on the validation set.
    Tries preferred_device ('cuda') first. If CUDA throws an error, automatically fallbacks to CPU.

    Returns:
        (trained_model, actual_device_used, training_duration_seconds)
    """
    p = dict(DEFAULT_TRAIN_PARAMS if params is None else params)
    early_stopping_rounds = p.pop("early_stopping_rounds", 25)

    start_time = time.time()
    actual_device = "cpu"

    # Attempt 1: Try preferred device (e.g. 'cuda')
    if preferred_device == "cuda":
        try:
            logger.info(f"[Trainer] Fitting {target_name} on CUDA (tree_method=hist)...")
            model = xgb.XGBRegressor(
                tree_method="hist",
                device="cuda",
                early_stopping_rounds=early_stopping_rounds,
                **p,
            )
            model.fit(
                X_train,
                y_train,
                eval_set=[(X_val, y_val)],
                verbose=False,
            )
            actual_device = "cuda"
            duration = round(time.time() - start_time, 2)
            logger.info(f"[Trainer] {target_name} CUDA training completed in {duration}s.")
            return model, actual_device, duration
        except Exception as e:
            logger.warning(
                f"[Trainer] CUDA training failed for {target_name} ({e}). Falling back to CPU..."
            )

    # Attempt 2 (or default): CPU execution
    start_time = time.time()
    logger.info(f"[Trainer] Fitting {target_name} on CPU (tree_method=hist)...")
    model = xgb.XGBRegressor(
        tree_method="hist",
        device="cpu",
        early_stopping_rounds=early_stopping_rounds,
        **p,
    )
    model.fit(
        X_train,
        y_train,
        eval_set=[(X_val, y_val)],
        verbose=False,
    )
    actual_device = "cpu"
    duration = round(time.time() - start_time, 2)
    logger.info(f"[Trainer] {target_name} CPU training completed in {duration}s.")
    return model, actual_device, duration


def train_models_for_dataset(
    dataset_dict: Dict[str, Any],
    train_params: dict = None,
) -> Dict[str, Any]:
    """
    Trains both Model 1 (Next_Period_Close) and Model 2 (Next_Period_Return)
    using the validated dataset split.

    Returns dict with trained models, device details, and timing.
    """
    device_info = get_device_info()
    preferred_device = device_info.get("selected_device", "cpu")

    X_train = dataset_dict["X_train"]
    X_val = dataset_dict["X_val"]
    y_train_close = dataset_dict["y_train_close"]
    y_val_close = dataset_dict["y_val_close"]
    y_train_return = dataset_dict["y_train_return"]
    y_val_return = dataset_dict["y_val_return"]

    # Train Model 1: Close Price
    close_model, close_device, close_dur = fit_single_model(
        X_train=X_train,
        y_train=y_train_close,
        X_val=X_val,
        y_val=y_val_close,
        target_name="Next_Period_Close",
        params=train_params,
        preferred_device=preferred_device,
    )

    # Train Model 2: Return %
    return_model, return_device, return_dur = fit_single_model(
        X_train=X_train,
        y_train=y_train_return,
        X_val=X_val,
        y_val=y_val_return,
        target_name="Next_Period_Return",
        params=train_params,
        preferred_device=preferred_device,
    )

    overall_device = "cuda" if (close_device == "cuda" and return_device == "cuda") else "cpu"

    return {
        "close_model": close_model,
        "return_model": return_model,
        "close_device": close_device,
        "return_device": return_device,
        "overall_device": overall_device,
        "gpu_details": device_info.get("gpu_name") if overall_device == "cuda" else None,
        "training_duration": round(close_dur + return_dur, 2),
        "params": DEFAULT_TRAIN_PARAMS if train_params is None else train_params,
    }

