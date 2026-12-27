"""
TradeX AI - PyTorch LSTM Module Configuration
Part 8: PyTorch LSTM, XGBoost vs LSTM Comparison & Hybrid Ensemble
"""

import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROCESSED_DATA_DIR = os.path.join(BASE_DIR, "data", "processed")
MODELS_DIR = os.path.join(BASE_DIR, "models", "lstm")
XGBOOST_MODELS_DIR = os.path.join(BASE_DIR, "models", "xgboost")
RAW_DATA_DIR = os.path.join(BASE_DIR, "data", "raw", "yfinance")

os.makedirs(MODELS_DIR, exist_ok=True)

# Sequence configuration
DEFAULT_SEQUENCE_LENGTH = 20

# LSTM Architecture Defaults
DEFAULT_HIDDEN_DIM_1 = 64
DEFAULT_HIDDEN_DIM_2 = 32
DEFAULT_FC_DIM = 32
DEFAULT_DROPOUT = 0.2

# Training Defaults
DEFAULT_EPOCHS = 100
DEFAULT_BATCH_SIZE = 32
DEFAULT_LEARNING_RATE = 0.001
DEFAULT_PATIENCE = 10
RANDOM_SEED = 42

# Supervised Targets
TARGET_CLOSE = "Next_Period_Close"
TARGET_RETURN = "Next_Period_Return"
EXCLUDED_COLUMNS = {"Date", TARGET_CLOSE, TARGET_RETURN}

# Market Direction Classification Thresholds
# Return > +0.5% is Bullish, < -0.5% is Bearish, between is Neutral
BULLISH_THRESHOLD = 0.005
BEARISH_THRESHOLD = -0.005
DIRECTION_CLASSES = ["BULLISH", "NEUTRAL", "BEARISH"]

# Model Metadata
MODEL_VERSION = "1.0.0"
PREPROCESSING_VERSION = "6.0"

