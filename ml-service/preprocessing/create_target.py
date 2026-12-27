"""
TradeX AI - Supervised Learning Target Creation
Part 6: Preprocessing - Step 4

Targets:
- Next_Period_Close = Close.shift(-1)
- Next_Period_Return = (Next_Period_Close / Close) - 1

The LAST row has NaN targets (latest week — no future data available).
It is separated as the "inference row" for future prediction use.
The training set excludes this last row.
"""

import pandas as pd
import numpy as np
import logging

logger = logging.getLogger(__name__)


def create_targets(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Create supervised learning targets.

    Returns:
        training_df  : All rows except last, with valid Next_Period_Close & Next_Period_Return
        inference_row: Last row (latest data point, NaN targets — for future prediction)
    """
    df = df.copy()

    # Shift close by -1 to create "next period" target (strictly forward shift, no leakage)
    df["Next_Period_Close"] = df["Close"].shift(-1)
    df["Next_Period_Return"] = (df["Next_Period_Close"] / df["Close"]) - 1

    # The last row will have NaN targets (no future data)
    inference_row = df.iloc[[-1]].copy()
    training_df = df.iloc[:-1].copy()

    # Verify: training_df should have NO NaN in targets
    nan_targets = training_df[["Next_Period_Close", "Next_Period_Return"]].isnull().sum().sum()
    if nan_targets > 0:
        logger.warning(f"[create_target] {nan_targets} NaN target values in training set (unexpected).")

    logger.info(
        f"[create_target] Training rows: {len(training_df)}, "
        f"Inference row (latest, no future): 1"
    )
    return training_df, inference_row
