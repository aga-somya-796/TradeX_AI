"""
TradeX AI - XGBoost Module Configuration
Part 7: GPU-Accelerated XGBoost Model Training & Prediction
"""

import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROCESSED_DATA_DIR = os.path.join(BASE_DIR, "data", "processed")
MODELS_DIR = os.path.join(BASE_DIR, "models", "xgboost")

os.makedirs(MODELS_DIR, exist_ok=True)

# ── Baseline Hyperparameters (Configurable) ──────────────────────────────────
DEFAULT_TRAIN_PARAMS = {
    "n_estimators": 300,
    "max_depth": 4,
    "learning_rate": 0.03,
    "subsample": 0.8,
    "colsample_bytree": 0.8,
    "objective": "reg:squarederror",
    "eval_metric": "rmse",
    "random_state": 42,
    "early_stopping_rounds": 25,
}

# ── Targets & Excluded Columns ───────────────────────────────────────────────
TARGET_CLOSE = "Next_Period_Close"
TARGET_RETURN = "Next_Period_Return"
EXCLUDED_COLUMNS = {"Date", TARGET_CLOSE, TARGET_RETURN}

# ── Directional Thresholds ───────────────────────────────────────────────────
# Returns > +0.5% are Bullish; < -0.5% are Bearish; in between is Neutral
BULLISH_THRESHOLD = 0.005
BEARISH_THRESHOLD = -0.005

MODEL_VERSION = "1.0.0"

