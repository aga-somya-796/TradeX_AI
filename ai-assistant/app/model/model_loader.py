"""
TradeX AI - Ollama Model & Runtime Inspector
Detects Ollama daemon reachability, installed model tags, and local hardware.
"""

import subprocess
import requests
from typing import Dict, Any, List, Tuple, Optional
from datetime import datetime, timezone
from app.config import settings


_cached_gpu_info: Optional[Dict[str, Any]] = None


def detect_gpu_info() -> Dict[str, Any]:
    """
    Detect local NVIDIA GPU availability via nvidia-smi with in-memory caching.
    Prevents repeated expensive PCIe subprocess spawns.
    """
    global _cached_gpu_info
    if _cached_gpu_info is not None:
        return _cached_gpu_info

    try:
        cmd = [
            "nvidia-smi",
            "--query-gpu=gpu_name,memory.total,driver_version",
            "--format=csv,noheader,nounits"
        ]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=3)
        if result.returncode == 0 and result.stdout.strip():
            lines = result.stdout.strip().split("\n")
            parts = [p.strip() for p in lines[0].split(",")]
            gpu_name = parts[0] if len(parts) > 0 else "NVIDIA GPU"
            vram_mb = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else None
            driver_ver = parts[2] if len(parts) > 2 else "Unknown"
            _cached_gpu_info = {
                "detected": True,
                "gpu_name": gpu_name,
                "vram_mb": vram_mb,
                "driver_version": driver_ver,
                "offload_capable": (vram_mb is not None and vram_mb >= 2048),
                "note": "Hardware detected via nvidia-smi. Ollama dynamically manages GPU layer offloading."
            }
            return _cached_gpu_info
    except Exception as e:
        _cached_gpu_info = {
            "detected": False,
            "gpu_name": None,
            "vram_mb": None,
            "note": f"nvidia-smi query unavailable: {type(e).__name__}"
        }
        return _cached_gpu_info

    _cached_gpu_info = {
        "detected": False,
        "gpu_name": None,
        "vram_mb": None,
        "note": "No NVIDIA GPU detected via nvidia-smi."
    }
    return _cached_gpu_info


class OllamaRuntimeInspector:
    """Manages diagnostics and status checks for the local Ollama backend."""

    def __init__(self, base_url: str = settings.OLLAMA_BASE_URL, target_model: str = settings.MODEL_NAME):
        self.base_url = base_url.rstrip("/")
        self.target_model = target_model
        self.session = requests.Session()

    def check_ollama_alive(self, timeout: float = settings.OLLAMA_CONNECT_TIMEOUT) -> Tuple[bool, Optional[str]]:
        """
        Check if the Ollama HTTP daemon is reachable.
        Returns: (is_alive, error_message)
        """
        try:
            resp = self.session.get(f"{self.base_url}/api/tags", timeout=timeout)
            if resp.status_code == 200:
                return True, None
            return False, f"Ollama HTTP {resp.status_code}: {resp.text[:120]}"
        except requests.exceptions.ConnectionError as ce:
            return False, f"Connection refused on {self.base_url}. Ensure Ollama is running."
        except requests.exceptions.Timeout:
            return False, f"Connection timed out after {timeout}s on {self.base_url}."
        except Exception as e:
            return False, f"Ollama probe error: {type(e).__name__} - {str(e)}"

    def list_installed_models(self, timeout: float = settings.OLLAMA_CONNECT_TIMEOUT) -> List[str]:
        """Query the /api/tags endpoint to list models locally installed."""
        try:
            resp = self.session.get(f"{self.base_url}/api/tags", timeout=timeout)
            if resp.status_code == 200:
                data = resp.json()
                models = [m.get("name", "") for m in data.get("models", []) if m.get("name")]
                return models
        except Exception:
            pass
        return []

    def is_target_model_installed(self, installed_models: List[str]) -> bool:
        """
        Verify if the target model is present in installed models.
        Handles both 'qwen2.5:3b' and 'qwen2.5:3b-instruct' or ':latest' variants.
        """
        target = self.target_model.lower().strip()
        target_base = target.split(":")[0]

        for m in installed_models:
            m_lower = m.lower().strip()
            if m_lower == target:
                return True
            # Also accept when model prefix matches and tag specifies 3b
            if target_base in m_lower and "3b" in m_lower:
                return True
        return False

    def evaluate_status(self) -> Dict[str, Any]:
        """
        Comprehensive evaluation returning verified state, model status, and setup instructions.
        Status values: 'ready', 'model_missing', 'ollama_unavailable', 'error'
        """
        alive, err_msg = self.check_ollama_alive()
        gpu_info = detect_gpu_info()
        timestamp = datetime.now(timezone.utc).isoformat()

        if not alive:
            return {
                "status": "offline",
                "model_status": "ollama_unavailable",
                "ollama_reachable": False,
                "installed_models": [],
                "target_model": self.target_model,
                "error_details": err_msg,
                "setup_guidance": "Start Ollama with 'ollama serve' or launch the Ollama desktop application.",
                "gpu_info": gpu_info,
                "last_checked": timestamp
            }

        installed = self.list_installed_models()
        is_installed = self.is_target_model_installed(installed)

        if not is_installed:
            return {
                "status": "degraded",
                "model_status": "model_missing",
                "ollama_reachable": True,
                "installed_models": installed,
                "target_model": self.target_model,
                "error_details": f"Model '{self.target_model}' is not present in local Ollama library.",
                "setup_guidance": f"Download the required model in terminal: ollama pull {self.target_model}",
                "gpu_info": gpu_info,
                "last_checked": timestamp
            }

        return {
            "status": "healthy",
            "model_status": "ready",
            "ollama_reachable": True,
            "installed_models": installed,
            "target_model": self.target_model,
            "error_details": None,
            "setup_guidance": None,
            "gpu_info": gpu_info,
            "last_checked": timestamp
        }


inspector = OllamaRuntimeInspector()

