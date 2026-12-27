"""
TradeX AI - Data Cleaning Pipeline
Part 6: Preprocessing - Step 1
"""

import pandas as pd
import numpy as np
import os
import logging
from preprocessing.config import RAW_DATA_DIR

logger = logging.getLogger(__name__)


def load_raw_csv(symbol: str, interval: str = "1d") -> pd.DataFrame:
    """Load raw OHLCV CSV from the yfinance raw data directory (default: daily 1d).

    IMPORTANT: When a specific interval is requested, ONLY that interval's file is
    loaded. Cross-interval fallback is NOT performed because mixing daily data into
    a weekly preprocessing pipeline (or vice-versa) would silently corrupt the dataset.
    """
    clean_interval = (interval or "1d").strip().lower()
    filename = f"{symbol.upper()}_{clean_interval}.csv"
    filepath = os.path.join(RAW_DATA_DIR, filename)
    if not os.path.exists(filepath):
        raise FileNotFoundError(
            f"Raw data file not found for {symbol} (interval={clean_interval}): {filepath}. "
            f"Please download historical data for {symbol} with interval='{clean_interval}' first "
            f"via POST /api/historical/download."
        )
    df = pd.read_csv(filepath, parse_dates=["Date"])
    return df


def clean_data(df: pd.DataFrame, symbol: str) -> tuple[pd.DataFrame, dict]:
    """
    Clean raw OHLCV data and return cleaned DataFrame + quality report.

    Steps:
    1. Parse and sort by Date (chronological)
    2. Remove exact duplicate rows
    3. Validate OHLC bounds (High >= Low, High >= Open, High >= Close, etc.)
    4. Remove rows with non-positive OHLCV values
    5. Handle missing values (forward-fill then drop remaining)
    6. Generate quality report
    """
    report = {
        "symbol": symbol,
        "raw_rows": len(df),
        "issues": [],
    }

    # 1. Ensure Date column is datetime and sort chronologically
    df = df.copy()
    df["Date"] = pd.to_datetime(df["Date"])
    df = df.sort_values("Date").reset_index(drop=True)

    # 2. Remove exact duplicate rows
    dup_count = df.duplicated().sum()
    if dup_count > 0:
        report["issues"].append(f"Removed {dup_count} exact duplicate rows.")
        df = df.drop_duplicates().reset_index(drop=True)

    # 3. Remove rows with non-positive OHLCV values (data corruption)
    ohlcv_cols = ["Open", "High", "Low", "Close", "Volume"]
    for col in ohlcv_cols:
        if col not in df.columns:
            raise ValueError(f"Missing required column: {col}")

    non_positive_mask = (df[ohlcv_cols] <= 0).any(axis=1)
    non_positive_count = non_positive_mask.sum()
    if non_positive_count > 0:
        report["issues"].append(f"Removed {non_positive_count} rows with non-positive OHLCV values.")
        df = df[~non_positive_mask].reset_index(drop=True)

    # 4. Validate OHLC bounds: High >= Open, High >= Close, High >= Low, Low <= Open, Low <= Close
    invalid_ohlc = (
        (df["High"] < df["Low"]) |
        (df["High"] < df["Open"]) |
        (df["High"] < df["Close"]) |
        (df["Low"] > df["Open"]) |
        (df["Low"] > df["Close"])
    )
    invalid_count = invalid_ohlc.sum()
    if invalid_count > 0:
        report["issues"].append(f"Removed {invalid_count} rows with invalid OHLC bounds.")
        df = df[~invalid_ohlc].reset_index(drop=True)

    # 5. Handle missing values (forward fill, then drop)
    missing_before = df[ohlcv_cols].isnull().sum().sum()
    if missing_before > 0:
        report["issues"].append(f"Found {missing_before} missing OHLCV values; forward-filled.")
        df[ohlcv_cols] = df[ohlcv_cols].ffill()
    still_missing = df[ohlcv_cols].isnull().sum().sum()
    if still_missing > 0:
        report["issues"].append(f"Dropped {still_missing} rows with unfillable missing values.")
        df = df.dropna(subset=ohlcv_cols).reset_index(drop=True)

    # Quality report summary
    report["cleaned_rows"] = len(df)
    report["removed_rows"] = report["raw_rows"] - report["cleaned_rows"]
    report["date_start"] = str(df["Date"].min().date()) if len(df) > 0 else None
    report["date_end"] = str(df["Date"].max().date()) if len(df) > 0 else None
    report["quality_status"] = "GOOD" if len(report["issues"]) == 0 else "CLEANED"
    if report["cleaned_rows"] < 50:
        report["quality_status"] = "INSUFFICIENT"
        report["issues"].append("Less than 50 clean rows; insufficient for ML training.")

    logger.info(f"[clean_data] {symbol}: {report['raw_rows']} raw → {report['cleaned_rows']} clean rows")
    return df, report
