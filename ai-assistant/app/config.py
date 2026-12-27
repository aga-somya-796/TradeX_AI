"""
TradeX AI - AI Investment Assistant Configuration
Centralized settings management for FastAPI microservice and Ollama inference.
"""

import os
from pathlib import Path
from typing import List
from dotenv import load_dotenv

# Base paths
BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"

if ENV_PATH.exists():
    load_dotenv(dotenv_path=ENV_PATH)
else:
    load_dotenv()


class Settings:
    """Application settings loaded from environment with production defaults."""

    # Server configuration
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8001"))
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")

    # CORS
    _cors_env: str = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5000,http://127.0.0.1:5173,http://127.0.0.1:5000")
    CORS_ORIGINS: List[str] = [origin.strip() for origin in _cors_env.split(",") if origin.strip()]

    # Ollama inference configuration
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
    MODEL_NAME: str = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

    # Timeouts (seconds) - Increased to 120s for comprehensive financial reports
    OLLAMA_CONNECT_TIMEOUT: float = float(os.getenv("OLLAMA_CONNECT_TIMEOUT", "5.0"))
    OLLAMA_READ_TIMEOUT: float = float(os.getenv("OLLAMA_READ_TIMEOUT", "120.0"))

    # Generation defaults - High token limit to prevent premature sentence cutoff
    DEFAULT_TEMPERATURE: float = float(os.getenv("TEMPERATURE", "0.3"))
    DEFAULT_TOP_P: float = float(os.getenv("TOP_P", "0.9"))
    DEFAULT_MAX_TOKENS: int = int(os.getenv("MAX_TOKENS", "2048"))

    # Service identification
    SERVICE_NAME: str = "TradeX AI Investment Assistant"
    SERVICE_VERSION: str = "1.0.0"


settings = Settings()
