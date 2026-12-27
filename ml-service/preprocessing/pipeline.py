"""
TradeX AI - End-to-End ML Preprocessing Pipeline
Part 6: Preprocessing - Master Pipeline

Usage:
    From Python: from preprocessing.pipeline import run_preprocessing_pipeline
    From CLI:    python -m preprocessing.pipeline --symbol AAPL
"""

import argparse
import logging
import sys
import os

# Ensure ml-service root is on path when called as CLI
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from preprocessing.clean_data import load_raw_csv, clean_data
from preprocessing.technical_indicators import add_all_indicators
from preprocessing.feature_engineering import add_lag_features
from preprocessing.create_target import create_targets
from preprocessing.prepare_dataset import (
    get_feature_columns,
    chronological_split,
    fit_and_scale,
    save_processed_data,
)
from preprocessing.validation import verify_no_lookahead

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def run_preprocessing_pipeline(symbol: str, interval: str = "1d") -> dict:
    """
    Full preprocessing pipeline for a given stock symbol.

    Steps:
    1. Load raw CSV (default: daily 1d)
    2. Clean data
    3. Add technical indicators
    4. Add lag features
    5. Create supervised targets
    6. Chronological split (70/15/15)
    7. Fit scaler on train, transform all
    8. Validate no leakage
    9. Save all artifacts

    Returns metadata dict with results and quality report.
    """
    symbol = symbol.upper()
    logger.info(f"[pipeline] Starting preprocessing for {symbol} (interval={interval})")

    # Step 1 & 2: Load and clean
    raw_df = load_raw_csv(symbol, interval=interval)
    clean_df, quality_report = clean_data(raw_df, symbol)

    if quality_report["quality_status"] == "INSUFFICIENT":
        raise ValueError(
            f"Insufficient data for {symbol}: only {quality_report['cleaned_rows']} rows after cleaning."
        )

    # Step 3: Technical indicators
    df_with_indicators = add_all_indicators(clean_df.copy())

    # Step 4: Lag features
    df_with_lags = add_lag_features(df_with_indicators)

    # Step 5: Create targets (returns training_df and inference row)
    training_df, inference_row = create_targets(df_with_lags)

    # Drop rows where NaN in feature columns due to rolling windows
    feature_cols_temp = get_feature_columns(training_df)
    training_df = training_df.dropna(subset=feature_cols_temp).reset_index(drop=True)
    logger.info(f"[pipeline] After dropping NaN rows: {len(training_df)} rows")

    # Step 6: Chronological split
    train_df, val_df, test_df = chronological_split(training_df)

    # Step 7: Scale features
    feature_cols = get_feature_columns(training_df)
    train_df, val_df, test_df, scaler = fit_and_scale(train_df, val_df, test_df, feature_cols)

    # Step 8: Validate no leakage
    leakage_report = verify_no_lookahead(train_df, val_df, test_df)
    if leakage_report["leakage_detected"]:
        raise RuntimeError(f"Data leakage detected for {symbol}: {leakage_report['issues']}")

    # Step 9: Save artifacts
    metadata = save_processed_data(
        symbol=symbol,
        processed_df=training_df,
        train_df=train_df,
        val_df=val_df,
        test_df=test_df,
        scaler=scaler,
        feature_cols=feature_cols,
        quality_report=quality_report,
        inference_row=inference_row,
    )

    metadata["leakage_validation"] = leakage_report
    logger.info(f"[pipeline] Preprocessing complete for {symbol}. Metadata: {metadata}")
    return metadata


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="TradeX AI ML Preprocessing Pipeline")
    parser.add_argument("--symbol", type=str, required=True, help="Stock symbol (e.g. AAPL)")
    args = parser.parse_args()
    result = run_preprocessing_pipeline(args.symbol)
    print(f"\nPreprocessing complete for {args.symbol}")
    print(f"  Total rows: {result['total_rows']}")
    print(f"  Features: {result['n_features']}")
    print(f"  Train: {result['train_rows']}, Val: {result['val_rows']}, Test: {result['test_rows']}")
