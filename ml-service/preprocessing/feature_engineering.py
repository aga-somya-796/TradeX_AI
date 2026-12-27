"""
TradeX AI - Lag-Based Feature Engineering
Part 6: Preprocessing - Step 3
Strictly NO lookahead leakage: all lags use only past data.
"""

import pandas as pd
import logging
from preprocessing.config import CLOSE_LAG_PERIODS, VOLUME_LAG_PERIODS, RETURN_LAG_PERIODS

logger = logging.getLogger(__name__)


def add_lag_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Add lag features for Close price, Volume, and 1-period Return.
    All lags use .shift(n) where n >= 1, so no future data leaks in.

    Features added:
    - Close_Lag_1, Close_Lag_2, Close_Lag_3, Close_Lag_5
    - Volume_Lag_1
    - Return_Lag_1, Return_Lag_2, Return_Lag_3
    """
    df = df.copy()

    # Close price lags
    for lag in CLOSE_LAG_PERIODS:
        df[f"Close_Lag_{lag}"] = df["Close"].shift(lag)

    # Volume lags
    for lag in VOLUME_LAG_PERIODS:
        df[f"Volume_Lag_{lag}"] = df["Volume"].shift(lag)

    # Return lags (using the 1-period return column)
    return_col = "Return_1P"
    if return_col in df.columns:
        for lag in RETURN_LAG_PERIODS:
            df[f"Return_Lag_{lag}"] = df[return_col].shift(lag)
    else:
        logger.warning(f"[feature_engineering] '{return_col}' column not found; skipping return lags.")

    lag_cols = (
        [f"Close_Lag_{l}" for l in CLOSE_LAG_PERIODS] +
        [f"Volume_Lag_{l}" for l in VOLUME_LAG_PERIODS] +
        [f"Return_Lag_{l}" for l in RETURN_LAG_PERIODS if return_col in df.columns]
    )
    logger.info(f"[feature_engineering] Added {len(lag_cols)} lag features: {lag_cols}")
    return df
