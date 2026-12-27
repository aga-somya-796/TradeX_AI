"""
TradeX AI - Model Comparison & Hybrid Ensemble Package
Part 8: XGBoost vs LSTM Comparison Engine and Hybrid Ensemble Predictions
"""

from ensemble.model_comparator import compare_models
from ensemble.hybrid_ensemble import generate_hybrid_prediction, evaluate_hybrid_ensemble

__all__ = [
    "compare_models",
    "generate_hybrid_prediction",
    "evaluate_hybrid_ensemble",
]

