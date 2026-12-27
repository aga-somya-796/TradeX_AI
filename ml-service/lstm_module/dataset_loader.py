"""
TradeX AI - LSTM Processed Dataset Loader
Part 8: Frequency-aware dataset ingestion and validation (1d / 1wk)
"""

import os
import json
import logging
import pandas as pd
from typing import Dict, Any, Tuple
from lstm_module.config import PROCESSED_DATA_DIR, TARGET_CLOSE, TARGET_RETURN

logger = logging.getLogger(__name__)


class DatasetValidationError(ValueError):
    """Raised when dataset schema, frequency, or integrity fails validation."""
    pass


def get_processed_directory(symbol: str, interval: str = "1d") -> str:
    """
    Locates the processed dataset directory for the given symbol and frequency.
    Checks frequency-separated folder first: data/processed/{symbol}/{interval}/
    Falls back to data/processed/{symbol}/ if files are directly located there.
    """
    clean_symbol = symbol.strip().upper()
    freq_dir = os.path.join(PROCESSED_DATA_DIR, clean_symbol, interval)
    if os.path.isdir(freq_dir):
        return freq_dir

    base_dir = os.path.join(PROCESSED_DATA_DIR, clean_symbol)
    if os.path.isdir(base_dir):
        return base_dir

    raise FileNotFoundError(
        f"Processed dataset directory not found for {clean_symbol} ({interval}) at {base_dir}. "
        f"Please run the preprocessing pipeline first."
    )


def load_lstm_dataset(symbol: str, interval: str = "1d") -> Dict[str, Any]:
    """
    Loads and validates Part 6 processed datasets for LSTM modeling.

    Returns:
    {
        "symbol": str,
        "interval": str,
        "feature_columns": list[str],
        "train_df": pd.DataFrame,
        "val_df": pd.DataFrame,
        "test_df": pd.DataFrame,
        "inf_df": pd.DataFrame,
        "metadata": dict,
        "date_ranges": dict,
    }
    """
    clean_symbol = symbol.strip().upper()
    proc_dir = get_processed_directory(clean_symbol, interval)

    meta_path = os.path.join(proc_dir, f"{clean_symbol}_metadata.json")
    train_path = os.path.join(proc_dir, f"{clean_symbol}_train.csv")
    val_path = os.path.join(proc_dir, f"{clean_symbol}_validation.csv")
    test_path = os.path.join(proc_dir, f"{clean_symbol}_test.csv")
    inf_path = os.path.join(proc_dir, f"{clean_symbol}_inference.csv")

    for fpath, label in [
        (meta_path, "metadata JSON"),
        (train_path, "training CSV"),
        (val_path, "validation CSV"),
        (test_path, "testing CSV"),
        (inf_path, "inference CSV"),
    ]:
        if not os.path.exists(fpath):
            raise DatasetValidationError(
                f"Missing {label} for {clean_symbol} ({interval}) at {fpath}."
            )

    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    feature_cols = meta.get("feature_columns", [])
    if not feature_cols:
        raise DatasetValidationError(f"Metadata for {clean_symbol} is missing feature_columns.")

    train_df = pd.read_csv(train_path)
    val_df = pd.read_csv(val_path)
    test_df = pd.read_csv(test_path)
    inf_df = pd.read_csv(inf_path)

    # Validate target columns
    for df, name in [(train_df, "train"), (val_df, "val"), (test_df, "test")]:
        for tgt in [TARGET_CLOSE, TARGET_RETURN]:
            if tgt not in df.columns:
                raise DatasetValidationError(f"Target '{tgt}' missing in {name} split.")

    # Validate feature columns exist
    for df, name in [(train_df, "train"), (val_df, "val"), (test_df, "test"), (inf_df, "inference")]:
        missing = [c for c in feature_cols if c not in df.columns]
        if missing:
            raise DatasetValidationError(f"Missing features in {name} split: {missing}")

    # Chronological ordering and no overlap
    if "Date" in train_df.columns and "Date" in val_df.columns and "Date" in test_df.columns:
        train_max = str(train_df["Date"].max())
        val_min = str(val_df["Date"].min())
        val_max = str(val_df["Date"].max())
        test_min = str(test_df["Date"].min())
        if train_max >= val_min:
            raise DatasetValidationError(f"Chronological overlap: train_max ({train_max}) >= val_min ({val_min}).")
        if val_max >= test_min:
            raise DatasetValidationError(f"Chronological overlap: val_max ({val_max}) >= test_min ({test_min}).")

    date_ranges = {
        "train": f"{train_df['Date'].min()} to {train_df['Date'].max()}" if "Date" in train_df.columns else "N/A",
        "val": f"{val_df['Date'].min()} to {val_df['Date'].max()}" if "Date" in val_df.columns else "N/A",
        "test": f"{test_df['Date'].min()} to {test_df['Date'].max()}" if "Date" in test_df.columns else "N/A",
        "inference": str(inf_df["Date"].iloc[-1]) if "Date" in inf_df.columns and len(inf_df) > 0 else "N/A",
    }

    return {
        "symbol": clean_symbol,
        "interval": interval,
        "feature_columns": feature_cols,
        "train_df": train_df,
        "val_df": val_df,
        "test_df": test_df,
        "inf_df": inf_df,
        "metadata": meta,
        "date_ranges": date_ranges,
        "row_counts": {
            "train": len(train_df),
            "val": len(val_df),
            "test": len(test_df),
            "inference": len(inf_df),
        },
    }

