"""
TradeX AI - AI Investment Assistant Microservice
FastAPI entry point for conversational stock analysis, educational explanations,
and Qwen2.5-3B-Instruct local inference via Ollama (Part 9 Stage 3-4).
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers.health_router import router as health_router
from app.routers.chat_router import router as chat_router

app = FastAPI(
    title=settings.SERVICE_NAME,
    description="Conversational financial investment assistant powered by Qwen2.5-3B-Instruct via Ollama.",
    version=settings.SERVICE_VERSION
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(health_router)
app.include_router(chat_router)


@app.get("/")
def root():
    """Root metadata probe."""
    return {
        "service": settings.SERVICE_NAME,
        "version": settings.SERVICE_VERSION,
        "target_model": settings.MODEL_NAME,
        "inference_engine": "Ollama Local REST API",
        "health_check": "/api/assistant/health",
        "chat_endpoint": "/api/assistant/chat"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=(settings.ENVIRONMENT == "development")
    )
