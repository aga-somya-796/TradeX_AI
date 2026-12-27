"""
TradeX AI - ML Preprocessing Configuration
Part 6: Data Preprocessing & Feature Engineering
"""

# ── Technical Indicator Windows ───────────────────────────────────────────────
SMA_WINDOWS = [5, 10, 20, 50]       # Simple Moving Average periods
EMA_WINDOWS = [12, 26]               # Exponential Moving Average periods
RSI_PERIOD = 14                      # RSI look-back period
MACD_FAST = 12                       # MACD fast EMA period
MACD_SLOW = 26                       # MACD slow EMA period
MACD_SIGNAL = 9                      # MACD signal line period
RETURN_PERIODS = [1, 5, 10]          # Percentage return look-back periods
VOLATILITY_WINDOW = 10               # Rolling volatility (std of returns) window

# ── Lag Feature Configuration ─────────────────────────────────────────────────
CLOSE_LAG_PERIODS = [1, 2, 3, 5]    # Close price lags
VOLUME_LAG_PERIODS = [1]             # Volume lags
RETURN_LAG_PERIODS = [1, 2, 3]      # Return lags (based on 1-period return)

# ── Dataset Split Ratios ──────────────────────────────────────────────────────
TRAIN_RATIO = 0.70
VAL_RATIO = 0.15
TEST_RATIO = 0.15

# ── Paths ─────────────────────────────────────────────────────────────────────
import os
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DATA_DIR = os.path.join(BASE_DIR, "data", "raw", "yfinance")
PROCESSED_DATA_DIR = os.path.join(BASE_DIR, "data", "processed")
