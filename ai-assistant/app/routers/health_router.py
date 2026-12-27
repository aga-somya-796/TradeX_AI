"""
TradeX AI - Health Check Router
Endpoints for monitoring AI Assistant microservice operational state and model readiness.
"""

from fastapi import APIRouter
from app.config import settings
from app.model.model_loader import inspector
from app.schemas.chat_schema import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health")
def root_health():
    """
    Standard lightweight health probe for orchestrators and uptime checks.
    """
    eval_result = inspector.evaluate_status()
    return {
        "status": "success",
        "service": settings.SERVICE_NAME,
        "version": settings.SERVICE_VERSION,
        "port": settings.PORT,
        "model_status": eval_result["model_status"],
        "target_model": eval_result["target_model"],
        "ollama_reachable": eval_result["ollama_reachable"],
        "gpu_detected": eval_result["gpu_info"].get("detected", False)
    }


@router.get("/api/assistant/health", response_model=HealthResponse)
def assistant_detailed_health() -> HealthResponse:
    """
    Comprehensive diagnostics endpoint detailing Ollama reachability,
    available models, GPU acceleration capability, and troubleshooting instructions.
    """
    eval_result = inspector.evaluate_status()
    return HealthResponse(
        status=eval_result["status"],
        service_name=settings.SERVICE_NAME,
        port=settings.PORT,
        model_name=eval_result["target_model"],
        model_status=eval_result["model_status"],
        inference_provider="Ollama (Local HTTP API)",
        ollama_reachable=eval_result["ollama_reachable"],
        ollama_base_url=settings.OLLAMA_BASE_URL,
        installed_models=eval_result["installed_models"],
        gpu_info=eval_result["gpu_info"],
        last_checked=eval_result["last_checked"],
        setup_guidance=eval_result["setup_guidance"]
    )

