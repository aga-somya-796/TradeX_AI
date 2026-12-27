"""
TradeX AI - Dataset Splitting & Scaling
Part 6: Preprocessing - Step 5

Chronological split: 70% train / 15% validation / 15% test
Scaler fitted ONLY on train set, applied to validation and test.
No data leakage.
"""

import os
import json
import pickle
import logging
import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler
from preprocessing.config import TRAIN_RATIO, VAL_RATIO, TEST_RATIO, PROCESSED_DATA_DIR

logger = logging.getLogger(__name__)


def get_feature_columns(df: pd.DataFrame) -> list[str]:
    """Return all numeric feature columns (excluding Date and target columns)."""
    exclude_cols = {"Date", "Next_Period_Close", "Next_Period_Return"}
    return [
        col for col in df.columns
        if col not in exclude_cols and pd.api.types.is_numeric_dtype(df[col])
    ]


def chronological_split(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split dataframe chronologically into train / val / test."""
    n = len(df)
    train_end = int(n * TRAIN_RATIO)
    val_end = train_end + int(n * VAL_RATIO)

    train_df = df.iloc[:train_end].copy()
    val_df = df.iloc[train_end:val_end].copy()
    test_df = df.iloc[val_end:].copy()

    logger.info(
        f"[prepare_dataset] Split: train={len(train_df)}, "
        f"val={len(val_df)}, test={len(test_df)} (total={n})"
    )
    return train_df, val_df, test_df


def fit_and_scale(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
    feature_cols: list[str]
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, MinMaxScaler]:
    """
    Fit MinMaxScaler on train_df features only, then transform all splits.
    Returns scaled DataFrames and the fitted scaler.
    """
    scaler = MinMaxScaler()

    # Fill NaN with column median before scaling (NaNs from rolling indicators at start)
    train_features = train_df[feature_cols].fillna(train_df[feature_cols].median())
    val_features = val_df[feature_cols].fillna(train_df[feature_cols].median())
    test_features = test_df[feature_cols].fillna(train_df[feature_cols].median())

    # Fit ONLY on training data
    scaler.fit(train_features)

    # Transform all splits
    train_df = train_df.copy()
    val_df = val_df.copy()
    test_df = test_df.copy()

    train_df[feature_cols] = scaler.transform(train_features)
    val_df[feature_cols] = scaler.transform(val_features)
    test_df[feature_cols] = scaler.transform(test_features)

    return train_df, val_df, test_df, scaler


def save_processed_data(
    symbol: str,
    processed_df: pd.DataFrame,
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
    scaler: MinMaxScaler,
    feature_cols: list[str],
    quality_report: dict,
    inference_row: pd.DataFrame,
) -> dict:
    """Save all processed data artifacts to ml-service/data/processed/{symbol}/"""
    out_dir = os.path.join(PROCESSED_DATA_DIR, symbol.upper())
    os.makedirs(out_dir, exist_ok=True)

    # Save CSVs
    processed_df.to_csv(os.path.join(out_dir, f"{symbol}_processed.csv"), index=False)
    train_df.to_csv(os.path.join(out_dir, f"{symbol}_train.csv"), index=False)
    val_df.to_csv(os.path.join(out_dir, f"{symbol}_validation.csv"), index=False)
    test_df.to_csv(os.path.join(out_dir, f"{symbol}_test.csv"), index=False)
    inference_row.to_csv(os.path.join(out_dir, f"{symbol}_inference.csv"), index=False)

    # Save scaler
    with open(os.path.join(out_dir, f"{symbol}_scaler.pkl"), "wb") as f:
        pickle.dump(scaler, f)

    # Build metadata
    metadata = {
        "symbol": symbol.upper(),
        "feature_columns": feature_cols,
        "n_features": len(feature_cols),
        "total_rows": len(processed_df),
        "train_rows": len(train_df),
        "val_rows": len(val_df),
        "test_rows": len(test_df),
        "train_ratio": TRAIN_RATIO,
        "val_ratio": VAL_RATIO,
        "test_ratio": TEST_RATIO,
        "scaler_type": "MinMaxScaler",
        "date_start": str(processed_df["Date"].min().date()) if "Date" in processed_df.columns else None,
        "date_end": str(processed_df["Date"].max().date()) if "Date" in processed_df.columns else None,
        "quality_report": quality_report,
        "targets": ["Next_Period_Close", "Next_Period_Return"],
        "status": "ready",
    }

    with open(os.path.join(out_dir, f"{symbol}_metadata.json"), "w") as f:
        json.dump(metadata, f, indent=2, default=str)

    logger.info(f"[prepare_dataset] Saved all artifacts to {out_dir}")
    return metadata
