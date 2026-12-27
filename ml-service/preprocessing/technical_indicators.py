"""
TradeX AI - Technical Indicators
Part 6: Preprocessing - Step 2
"""

import pandas as pd
import numpy as np
import logging
from preprocessing.config import (
    SMA_WINDOWS, EMA_WINDOWS, RSI_PERIOD,
    MACD_FAST, MACD_SLOW, MACD_SIGNAL,
    RETURN_PERIODS, VOLATILITY_WINDOW
)

logger = logging.getLogger(__name__)


def add_sma(df: pd.DataFrame) -> pd.DataFrame:
    """Add Simple Moving Averages for configured windows."""
    for window in SMA_WINDOWS:
        df[f"SMA_{window}"] = df["Close"].rolling(window=window, min_periods=window).mean()
    return df


def add_ema(df: pd.DataFrame) -> pd.DataFrame:
    """Add Exponential Moving Averages for configured windows."""
    for window in EMA_WINDOWS:
        df[f"EMA_{window}"] = df["Close"].ewm(span=window, adjust=False).mean()
    return df


def add_rsi(df: pd.DataFrame) -> pd.DataFrame:
    """
    Add RSI (Relative Strength Index) using Wilder's smoothing method.
    RSI = 100 - 100 / (1 + RS) where RS = avg_gain / avg_loss
    """
    delta = df["Close"].diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)

    # Wilder's smoothing (equivalent to EMA with alpha = 1/period)
    avg_gain = gain.ewm(alpha=1.0 / RSI_PERIOD, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / RSI_PERIOD, adjust=False).mean()

    rs = avg_gain / avg_loss.replace(0, np.nan)
    df["RSI_14"] = 100 - (100 / (1 + rs))
    df["RSI_14"] = df["RSI_14"].clip(0, 100)
    return df


def add_macd(df: pd.DataFrame) -> pd.DataFrame:
    """Add MACD line, Signal line, and Histogram."""
    ema_fast = df["Close"].ewm(span=MACD_FAST, adjust=False).mean()
    ema_slow = df["Close"].ewm(span=MACD_SLOW, adjust=False).mean()
    df["MACD_Line"] = ema_fast - ema_slow
    df["MACD_Signal"] = df["MACD_Line"].ewm(span=MACD_SIGNAL, adjust=False).mean()
    df["MACD_Histogram"] = df["MACD_Line"] - df["MACD_Signal"]
    return df


def add_returns(df: pd.DataFrame) -> pd.DataFrame:
    """Add percentage returns for configured periods."""
    for period in RETURN_PERIODS:
        df[f"Return_{period}P"] = df["Close"].pct_change(periods=period)
    return df


def add_volatility(df: pd.DataFrame) -> pd.DataFrame:
    """Add rolling volatility (std of 1-period returns)."""
    one_period_return = df["Close"].pct_change(1)
    df[f"Volatility_{VOLATILITY_WINDOW}"] = one_period_return.rolling(
        window=VOLATILITY_WINDOW, min_periods=VOLATILITY_WINDOW
    ).std()
    return df


def add_price_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add High-Low range and Open-Close change."""
    df["HL_Range"] = df["High"] - df["Low"]
    df["OC_Change"] = df["Close"] - df["Open"]
    return df


def add_volume_change(df: pd.DataFrame) -> pd.DataFrame:
    """Add Volume change percentage."""
    df["Volume_Change_Pct"] = df["Volume"].pct_change(1)
    return df


def add_all_indicators(df: pd.DataFrame) -> pd.DataFrame:
    """Apply all technical indicators to the dataframe."""
    df = add_sma(df)
    df = add_ema(df)
    df = add_rsi(df)
    df = add_macd(df)
    df = add_returns(df)
    df = add_volatility(df)
    df = add_price_features(df)
    df = add_volume_change(df)
    logger.info(f"[technical_indicators] Added indicators. Columns: {list(df.columns)}")
    return df
