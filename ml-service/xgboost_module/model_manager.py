"""
TradeX AI - XGBoost Model Manager
Part 7: Model persistence in native JSON format, metadata management, and model registry
"""

import os
import json
import logging
import shutil
from datetime import datetime, timezone
import xgboost as xgb
from typing import Dict, Any, Optional, List
from xgboost_module.config import MODELS_DIR, MODEL_VERSION

logger = logging.getLogger(__name__)


def get_model_directory(symbol: str) -> str:
    """Returns the absolute directory path for a stock's trained XGBoost models."""
    return os.path.join(MODELS_DIR, symbol.strip().upper())


def check_models_exist(symbol: str) -> bool:
    """Checks whether both models and metadata files exist for a symbol."""
    mdir = get_model_directory(symbol)
    if not os.path.isdir(mdir):
        return False
    required = ["close_model.json", "return_model.json", "metadata.json", "evaluation_report.json"]
    return all(os.path.exists(os.path.join(mdir, f)) and os.path.getsize(os.path.join(mdir, f)) > 0 for f in required)


def save_models_atomically(
    symbol: str,
    close_model: xgb.XGBRegressor,
    return_model: xgb.XGBRegressor,
    metadata: Dict[str, Any],
    evaluation_report: Dict[str, Any],
) -> str:
    """
    Saves models and reports atomically to a temporary staging folder first,
    then moves to the final directory to avoid corrupting existing working models.
    """
    clean_symbol = symbol.strip().upper()
    final_dir = get_model_directory(clean_symbol)
    staging_dir = os.path.join(MODELS_DIR, f".staging_{clean_symbol}")

    os.makedirs(staging_dir, exist_ok=True)

    try:
        close_path = os.path.join(staging_dir, "close_model.json")
        return_path = os.path.join(staging_dir, "return_model.json")
        meta_path = os.path.join(staging_dir, "metadata.json")
        eval_path = os.path.join(staging_dir, "evaluation_report.json")

        # Save native XGBoost models
        close_model.save_model(close_path)
        return_model.save_model(return_path)

        # Save metadata and evaluation reports
        with open(meta_path, "w", encoding="utf-8") as f:
            json.dump(metadata, f, indent=2)

        with open(eval_path, "w", encoding="utf-8") as f:
            json.dump(evaluation_report, f, indent=2)

        # Atomic switch: if final exists, remove and replace
        if os.path.exists(final_dir):
            shutil.rmtree(final_dir)
        os.rename(staging_dir, final_dir)

        logger.info(f"[ModelManager] Successfully saved models for {clean_symbol} to {final_dir}")
        return final_dir

    except Exception as e:
        if os.path.exists(staging_dir):
            shutil.rmtree(staging_dir, ignore_errors=True)
        raise RuntimeError(f"Failed to save models for {clean_symbol}: {e}")


def load_models_for_symbol(symbol: str) -> Dict[str, Any]:
    """
    Loads trained close_model, return_model, metadata, and evaluation report for a symbol.
    """
    clean_symbol = symbol.strip().upper()
    mdir = get_model_directory(clean_symbol)

    if not check_models_exist(clean_symbol):
        raise FileNotFoundError(
            f"Trained XGBoost models not found for {clean_symbol} at {mdir}. Please train the model first."
        )

    close_model = xgb.XGBRegressor()
    close_model.load_model(os.path.join(mdir, "close_model.json"))

    return_model = xgb.XGBRegressor()
    return_model.load_model(os.path.join(mdir, "return_model.json"))

    with open(os.path.join(mdir, "metadata.json"), "r", encoding="utf-8") as f:
        meta = json.load(f)

    with open(os.path.join(mdir, "evaluation_report.json"), "r", encoding="utf-8") as f:
        eval_report = json.load(f)

    return {
        "symbol": clean_symbol,
        "close_model": close_model,
        "return_model": return_model,
        "metadata": meta,
        "evaluation_report": eval_report,
    }


def list_trained_models() -> List[Dict[str, Any]]:
    """Lists all symbols with trained models available on disk."""
    results = []
    if not os.path.exists(MODELS_DIR):
        return results

    for name in os.listdir(MODELS_DIR):
        if name.startswith("."):
            continue
        p = os.path.join(MODELS_DIR, name)
        if os.path.isdir(p) and check_models_exist(name):
            try:
                with open(os.path.join(p, "metadata.json"), "r", encoding="utf-8") as f:
                    meta = json.load(f)
                results.append({
                    "symbol": name,
                    "model_type": meta.get("model_type", "XGBoost Regressor"),
                    "version": meta.get("model_version", MODEL_VERSION),
                    "training_timestamp": meta.get("training_timestamp"),
                    "device": meta.get("actual_training_device", "cpu"),
                    "gpu_name": meta.get("gpu_details"),
                    "n_features": meta.get("n_features"),
                })
            except Exception:
                pass

    return sorted(results, key=lambda x: x["symbol"])

