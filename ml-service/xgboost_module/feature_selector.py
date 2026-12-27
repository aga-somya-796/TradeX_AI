"""
TradeX AI - Feature Schema & Importance Extractor
Part 7: Ensures consistent feature ordering and extracts ranked feature importance
"""

import logging
from typing import List, Dict, Any
import numpy as np

logger = logging.getLogger(__name__)


def validate_feature_schema(actual_features: List[str], expected_features: List[str]) -> bool:
    """
    Validates that the input features match the model's expected feature names and order exactly.
    """
    return list(actual_features) == list(expected_features)


def extract_feature_importance(model, feature_names: List[str]) -> Dict[str, Any]:
    """
    Extracts feature importance scores from a trained XGBoost Booster or XGBRegressor.
    Returns:
    - importance_scores: Dict[feature_name, score] (normalized gain)
    - ranked_features: List of { "feature": str, "importance": float, "rank": int }
    - top_10: Top 10 most influential features
    """
    try:
        # If XGBRegressor sklearn API
        booster = model.get_booster() if hasattr(model, "get_booster") else model
        score_dict = booster.get_score(importance_type="gain")
    except Exception as e:
        logger.warning(f"[FeatureSelector] Could not extract booster gain: {e}")
        score_dict = {}

    total_gain = sum(score_dict.values()) if score_dict else 0.0

    # Build importance for all features in expected order
    importance_map = {}
    for feat in feature_names:
        raw_val = score_dict.get(feat, 0.0)
        norm_val = (raw_val / total_gain) if total_gain > 0 else 0.0
        importance_map[feat] = round(float(norm_val), 6)

    # Sort descending
    sorted_items = sorted(importance_map.items(), key=lambda x: x[1], reverse=True)
    ranked = [
        {"feature": feat, "importance": round(score * 100, 2), "rank": i + 1}
        for i, (feat, score) in enumerate(sorted_items)
    ]

    return {
        "importance_type": "gain",
        "ranked_features": ranked,
        "top_10": ranked[:10],
    }

