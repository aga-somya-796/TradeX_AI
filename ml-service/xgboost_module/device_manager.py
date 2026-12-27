"""
TradeX AI - GPU Detection & Automatic Device Selection
Part 7: Device Manager for XGBoost
"""

import logging
import subprocess
import xgboost as xgb
import numpy as np

logger = logging.getLogger(__name__)

# Cached device probe result
_DEVICE_CACHE = None


def detect_nvidia_gpu() -> dict:
    """
    Query the host system for an NVIDIA GPU via nvidia-smi.
    Returns GPU model name, driver version, and CUDA version if available.
    """
    info = {
        "gpu_present": False,
        "gpu_name": None,
        "driver_version": None,
        "cuda_version": None,
    }
    try:
        res = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,driver_version", "--format=csv,noheader,nounits"],
            capture_output=True,
            text=True,
            timeout=3,
        )
        if res.returncode == 0 and res.stdout.strip():
            lines = res.stdout.strip().split("\n")
            if lines and "," in lines[0]:
                parts = lines[0].split(",")
                info["gpu_present"] = True
                info["gpu_name"] = parts[0].strip()
                if len(parts) > 1:
                    info["driver_version"] = parts[1].strip()
    except Exception as e:
        logger.debug(f"[DeviceManager] nvidia-smi probe notice: {e}")

    # Check CUDA version via nvidia-smi banner if present
    if info["gpu_present"]:
        try:
            res_all = subprocess.run(["nvidia-smi"], capture_output=True, text=True, timeout=3)
            if "CUDA Version:" in res_all.stdout:
                part = res_all.stdout.split("CUDA Version:")[1].split("|")[0].strip()
                info["cuda_version"] = part
        except Exception:
            pass

    return info


def probe_xgboost_cuda() -> bool:
    """
    Perform a lightweight live probe to verify XGBoost can allocate memory
    and fit a minimal model on CUDA without throwing an exception.
    """
    try:
        X_probe = np.array([[1.0, 2.0], [3.0, 4.0]], dtype=np.float32)
        y_probe = np.array([1.0, 2.0], dtype=np.float32)
        probe_reg = xgb.XGBRegressor(tree_method="hist", device="cuda", n_estimators=1)
        probe_reg.fit(X_probe, y_probe)
        return True
    except Exception as e:
        logger.info(f"[DeviceManager] XGBoost CUDA probe unsuccessful: {e}")
        return False


def get_device_info(force_refresh: bool = False) -> dict:
    """
    Returns complete device inspection report:
    - GPU presence & name
    - CUDA compatibility
    - XGBoost version
    - Selected training device ("cuda" or "cpu")
    """
    global _DEVICE_CACHE
    if _DEVICE_CACHE is not None and not force_refresh:
        return _DEVICE_CACHE

    gpu_info = detect_nvidia_gpu()
    xgboost_version = getattr(xgb, "__version__", "unknown")
    cuda_compatible = False
    selected_device = "cpu"

    if gpu_info["gpu_present"]:
        cuda_compatible = probe_xgboost_cuda()
        if cuda_compatible:
            selected_device = "cuda"

    result = {
        "xgboost_version": xgboost_version,
        "gpu_available": gpu_info["gpu_present"],
        "gpu_name": gpu_info["gpu_name"],
        "driver_version": gpu_info["driver_version"],
        "cuda_version": gpu_info["cuda_version"],
        "cuda_compatible": cuda_compatible,
        "selected_device": selected_device,
        "tree_method": "hist",
        "description": (
            f"GPU Acceleration Enabled ({gpu_info['gpu_name']})"
            if selected_device == "cuda"
            else "CPU hist mode (GPU not detected or CUDA unavailable)"
        ),
    }

    _DEVICE_CACHE = result
    logger.info(f"[DeviceManager] Device selected: {selected_device} (GPU: {gpu_info['gpu_name']})")
    return result


def select_training_device() -> str:
    """
    Returns 'cuda' if GPU is verified and compatible, otherwise 'cpu'.
    """
    info = get_device_info()
    return info["selected_device"]

