"""
TradeX AI - Processed Dataset Loader & Validation
Part 7: Loads and validates Part 6 datasets for XGBoost training
"""

import os
import json
import logging
import pandas as pd
import numpy as np
from typing import Dict, Any, Tuple
from xgboost_module.config import PROCESSED_DATA_DIR, TARGET_CLOSE, TARGET_RETURN, EXCLUDED_COLUMNS

logger = logging.getLogger(__name__)


class DatasetValidationError(ValueError):
    """Custom exception raised when dataset schema or integrity fails validation."""
    pass


def load_and_validate_dataset(symbol: str) -> Dict[str, Any]:
    """
    Loads Part 6 processed datasets for a stock symbol and performs rigorous validation.

    Returns dict:
    {
        "symbol": str,
        "feature_columns": list[str],
        "X_train": pd.DataFrame,
        "y_train_close": pd.Series,
        "y_train_return": pd.Series,
        "X_val": pd.DataFrame,
        "y_val_close": pd.Series,
        "y_val_return": pd.Series,
        "X_test": pd.DataFrame,
        "y_test_close": pd.Series,
        "y_test_return": pd.Series,
        "X_inference": pd.DataFrame,
        "metadata": dict,
        "date_ranges": dict,
    }
    """
    clean_symbol = symbol.strip().upper()
    stock_dir = os.path.join(PROCESSED_DATA_DIR, clean_symbol)

    if not os.path.isdir(stock_dir):
        raise DatasetValidationError(
            f"Processed data directory not found for {clean_symbol} at: {stock_dir}. "
            f"Please run the Part 6 preprocessing pipeline first."
        )

    # 1. Check all required files exist
    meta_path = os.path.join(stock_dir, f"{clean_symbol}_metadata.json")
    train_path = os.path.join(stock_dir, f"{clean_symbol}_train.csv")
    val_path = os.path.join(stock_dir, f"{clean_symbol}_validation.csv")
    test_path = os.path.join(stock_dir, f"{clean_symbol}_test.csv")
    inf_path = os.path.join(stock_dir, f"{clean_symbol}_inference.csv")

    for fpath, label in [
        (meta_path, "metadata"),
        (train_path, "train CSV"),
        (val_path, "validation CSV"),
        (test_path, "test CSV"),
        (inf_path, "inference CSV"),
    ]:
        if not os.path.exists(fpath):
            raise DatasetValidationError(
                f"Missing {label} for {clean_symbol}: {fpath}. Part 6 preprocessing must complete first."
            )

    # 2. Read metadata
    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    feature_cols = meta.get("feature_columns", [])
    if not feature_cols:
        raise DatasetValidationError(f"Metadata for {clean_symbol} does not list feature_columns.")

    # 3. Read CSVs
    train_df = pd.read_csv(train_path)
    val_df = pd.read_csv(val_path)
    test_df = pd.read_csv(test_path)
    inf_df = pd.read_csv(inf_path)

    # 4. Check targets exist in train, val, and test
    for df, split_name in [(train_df, "train"), (val_df, "validation"), (test_df, "test")]:
        for tgt in [TARGET_CLOSE, TARGET_RETURN]:
            if tgt not in df.columns:
                raise DatasetValidationError(f"Target column '{tgt}' missing in {split_name} split for {clean_symbol}.")

    # 5. Check all feature columns exist in every split
    for df, split_name in [
        (train_df, "train"),
        (val_df, "validation"),
        (test_df, "test"),
        (inf_df, "inference"),
    ]:
        missing_feats = [col for col in feature_cols if col not in df.columns]
        if missing_feats:
            raise DatasetValidationError(
                f"Missing features {missing_feats} in {split_name} split for {clean_symbol}."
            )

    # 6. Verify chronological ordering & no date overlap
    if "Date" in train_df.columns and "Date" in val_df.columns and "Date" in test_df.columns:
        train_max_date = str(train_df["Date"].max())
        val_min_date = str(val_df["Date"].min())
        val_max_date = str(val_df["Date"].max())
        test_min_date = str(test_df["Date"].min())

        if train_max_date >= val_min_date:
            raise DatasetValidationError(
                f"Date overlap detected: train max ({train_max_date}) >= val min ({val_min_date})."
            )
        if val_max_date >= test_min_date:
            raise DatasetValidationError(
                f"Date overlap detected: val max ({val_max_date}) >= test min ({test_min_date})."
            )

    # 7. Check for NaN or Inf in features
    for df, split_name in [(train_df, "train"), (val_df, "validation"), (test_df, "test")]:
        X_split = df[feature_cols]
        nan_count = X_split.isna().sum().sum()
        if nan_count > 0:
            raise DatasetValidationError(f"Found {nan_count} NaN values in {split_name} features for {clean_symbol}.")
        inf_count = np.isinf(X_split.values).sum()
        if inf_count > 0:
            raise DatasetValidationError(f"Found {inf_count} infinite values in {split_name} features for {clean_symbol}.")

    # 8. Check for NaN in targets
    for df, split_name in [(train_df, "train"), (val_df, "validation"), (test_df, "test")]:
        for tgt in [TARGET_CLOSE, TARGET_RETURN]:
            nan_tgt = df[tgt].isna().sum()
            if nan_tgt > 0:
                raise DatasetValidationError(f"Found {nan_tgt} NaN target values for '{tgt}' in {split_name} split.")

    # 9. Verify targets are strictly excluded from feature inputs
    for tgt in [TARGET_CLOSE, TARGET_RETURN]:
        if tgt in feature_cols:
            raise DatasetValidationError(f"Target '{tgt}' illegally included in input feature list!")

    date_ranges = {
        "train": f"{train_df['Date'].min()} to {train_df['Date'].max()}" if "Date" in train_df.columns else "N/A",
        "val": f"{val_df['Date'].min()} to {val_df['Date'].max()}" if "Date" in val_df.columns else "N/A",
        "test": f"{test_df['Date'].min()} to {test_df['Date'].max()}" if "Date" in test_df.columns else "N/A",
        "inference": str(inf_df["Date"].iloc[-1]) if "Date" in inf_df.columns and len(inf_df) > 0 else "N/A",
    }

    return {
        "symbol": clean_symbol,
        "feature_columns": list(feature_cols),
        "X_train": train_df[feature_cols],
        "y_train_close": train_df[TARGET_CLOSE],
        "y_train_return": train_df[TARGET_RETURN],
        "X_val": val_df[feature_cols],
        "y_val_close": val_df[TARGET_CLOSE],
        "y_val_return": val_df[TARGET_RETURN],
        "X_test": test_df[feature_cols],
        "y_test_close": test_df[TARGET_CLOSE],
        "y_test_return": test_df[TARGET_RETURN],
        "X_inference": inf_df[feature_cols].iloc[[-1]],
        "metadata": meta,
        "date_ranges": date_ranges,
        "row_counts": {
            "train": len(train_df),
            "val": len(val_df),
            "test": len(test_df),
            "inference": len(inf_df),
        },
    }

