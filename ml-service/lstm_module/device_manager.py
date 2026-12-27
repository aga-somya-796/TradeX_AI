"""
TradeX AI - PyTorch Device Manager
Part 8: Hardware acceleration detection (CUDA) with graceful CPU fallback
"""

import logging
import torch

logger = logging.getLogger(__name__)


def get_device_info() -> dict:
    """
    Detects PyTorch hardware acceleration environment.
    Verifies CUDA availability, device name, and tests memory initialization.
    Safely falls back to CPU if CUDA fails or is unavailable.
    """
    cuda_available = torch.cuda.is_available()
    selected_device = "cpu"
    gpu_name = None
    cuda_version = None
    cpu_fallback = False
    error_message = None

    if cuda_available:
        try:
            # Test allocating a small tensor on CUDA
            test_tensor = torch.zeros(1, device="cuda")
            selected_device = "cuda"
            gpu_name = torch.cuda.get_device_name(0)
            cuda_version = torch.version.cuda
            del test_tensor
            torch.cuda.empty_cache()
            logger.info(f"[PyTorchDevice] CUDA accelerated: {gpu_name} (CUDA {cuda_version})")
        except Exception as e:
            cpu_fallback = True
            selected_device = "cpu"
            error_message = str(e)
            logger.warning(f"[PyTorchDevice] CUDA detected but initialization failed: {e}. Falling back to CPU.")
    else:
        logger.info("[PyTorchDevice] CUDA unavailable. Running on CPU mode.")

    return {
        "torch_version": torch.__version__,
        "cuda_available": cuda_available,
        "selected_device": selected_device,
        "gpu_name": gpu_name,
        "cuda_version": cuda_version,
        "cpu_fallback": cpu_fallback,
        "error": error_message,
    }


def get_device() -> torch.device:
    """Returns the optimal torch.device (cuda if operational, else cpu)."""
    info = get_device_info()
    return torch.device(info["selected_device"])

