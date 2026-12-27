"""
TradeX AI - PyTorch LSTM Model Manager
Part 8: Frequency-separated atomic persistence, checkpoint loading, and registry
"""

import os
import json
import shutil
import logging
import torch
from typing import Dict, Any, Optional, List
from lstm_module.config import MODELS_DIR, MODEL_VERSION
from lstm_module.model import StockDualLSTM

logger = logging.getLogger(__name__)


def get_lstm_model_dir(symbol: str, interval: str = "1d") -> str:
    """Returns absolute path to frequency-separated model directory."""
    return os.path.join(MODELS_DIR, symbol.strip().upper(), interval.strip().lower())


def check_lstm_models_exist(symbol: str, interval: str = "1d") -> bool:
    """Checks whether trained LSTM weights and metadata exist on disk."""
    mdir = get_lstm_model_dir(symbol, interval)
    if not os.path.isdir(mdir):
        return False
    required = ["model.pth", "metadata.json", "evaluation_report.json"]
    return all(os.path.exists(os.path.join(mdir, f)) and os.path.getsize(os.path.join(mdir, f)) > 0 for f in required)


def save_lstm_artifacts_atomically(
    symbol: str,
    interval: str,
    model: StockDualLSTM,
    metadata: Dict[str, Any],
    evaluation_report: Dict[str, Any],
    training_history: Dict[str, Any],
) -> str:
    """
    Saves PyTorch LSTM weights, metadata, evaluation report, and training history atomically.
    Staged in a temporary directory and renamed to prevent partial writes.
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()
    final_dir = get_lstm_model_dir(clean_symbol, clean_interval)
    staging_dir = os.path.join(MODELS_DIR, f".staging_{clean_symbol}_{clean_interval}")

    os.makedirs(staging_dir, exist_ok=True)

    try:
        model_path = os.path.join(staging_dir, "model.pth")
        meta_path = os.path.join(staging_dir, "metadata.json")
        eval_path = os.path.join(staging_dir, "evaluation_report.json")
        history_path = os.path.join(staging_dir, "training_history.json")

        # 1. Save PyTorch state dictionary
        torch.save(model.state_dict(), model_path)

        # 2. Save JSON artifacts (exclude any raw numpy arrays from report)
        cleaned_eval = {k: v for k, v in evaluation_report.items() if k != "raw_predictions"}
        with open(eval_path, "w", encoding="utf-8") as f:
            json.dump(cleaned_eval, f, indent=2)

        with open(meta_path, "w", encoding="utf-8") as f:
            json.dump(metadata, f, indent=2)

        with open(history_path, "w", encoding="utf-8") as f:
            json.dump(training_history, f, indent=2)

        # 3. Atomic rename
        os.makedirs(os.path.dirname(final_dir), exist_ok=True)
        if os.path.exists(final_dir):
            shutil.rmtree(final_dir)
        os.rename(staging_dir, final_dir)

        logger.info(f"[LSTMModelManager] Successfully persisted LSTM for {clean_symbol}/{clean_interval} to {final_dir}")
        return final_dir

    except Exception as e:
        if os.path.exists(staging_dir):
            shutil.rmtree(staging_dir, ignore_errors=True)
        raise RuntimeError(f"Failed to save LSTM model for {clean_symbol}/{clean_interval}: {e}")


def load_lstm_bundle(symbol: str, interval: str = "1d", device: Optional[torch.device] = None) -> Dict[str, Any]:
    """
    Loads trained StockDualLSTM, metadata, evaluation report, and training history.
    """
    clean_symbol = symbol.strip().upper()
    clean_interval = interval.strip().lower()
    mdir = get_lstm_model_dir(clean_symbol, clean_interval)

    if not check_lstm_models_exist(clean_symbol, clean_interval):
        raise FileNotFoundError(
            f"No trained LSTM model found for {clean_symbol} ({clean_interval}) at {mdir}. "
            f"Please run LSTM training first."
        )

    # Load metadata
    with open(os.path.join(mdir, "metadata.json"), "r", encoding="utf-8") as f:
        meta = json.load(f)

    # Load evaluation report
    with open(os.path.join(mdir, "evaluation_report.json"), "r", encoding="utf-8") as f:
        eval_report = json.load(f)

    # Load history if available
    history = {}
    history_file = os.path.join(mdir, "training_history.json")
    if os.path.exists(history_file):
        with open(history_file, "r", encoding="utf-8") as f:
            history = json.load(f)

    # Reconstruct model architecture
    arch = meta.get("model_architecture", {})
    input_dim = arch.get("input_dim", meta.get("n_features", 30))
    hidden_dim_1 = arch.get("hidden_dim_1", 64)
    hidden_dim_2 = arch.get("hidden_dim_2", 32)
    fc_dim = arch.get("fc_dim", 32)
    dropout = arch.get("dropout", 0.2)

    model = StockDualLSTM(
        input_dim=input_dim,
        hidden_dim_1=hidden_dim_1,
        hidden_dim_2=hidden_dim_2,
        fc_dim=fc_dim,
        dropout=dropout,
    )

    map_location = device if device is not None else torch.device("cpu")
    state_dict = torch.load(os.path.join(mdir, "model.pth"), map_location=map_location)
    model.load_state_dict(state_dict)

    if device is not None:
        model = model.to(device)
    model.eval()

    return {
        "symbol": clean_symbol,
        "interval": clean_interval,
        "model": model,
        "metadata": meta,
        "evaluation_report": eval_report,
        "training_history": history,
    }


def list_trained_lstm_models() -> List[Dict[str, Any]]:
    """Lists all symbols and intervals with trained LSTM models available on disk."""
    results = []
    if not os.path.exists(MODELS_DIR):
        return results

    for sym in os.listdir(MODELS_DIR):
        if sym.startswith("."):
            continue
        sym_dir = os.path.join(MODELS_DIR, sym)
        if not os.path.isdir(sym_dir):
            continue

        for interval in ["1d", "1wk"]:
            if check_lstm_models_exist(sym, interval):
                try:
                    p = get_lstm_model_dir(sym, interval)
                    with open(os.path.join(p, "metadata.json"), "r", encoding="utf-8") as f:
                        meta = json.load(f)
                    results.append({
                        "symbol": sym,
                        "interval": interval,
                        "model_type": meta.get("model_type", "PyTorch StockDualLSTM"),
                        "version": meta.get("model_version", MODEL_VERSION),
                        "training_timestamp": meta.get("training_timestamp"),
                        "device": meta.get("actual_training_device", "cpu"),
                        "gpu_name": meta.get("gpu_details"),
                        "n_features": meta.get("n_features"),
                        "sequence_length": meta.get("sequence_length", 20),
                    })
                except Exception:
                    pass

    return sorted(results, key=lambda x: (x["symbol"], x["interval"]))

