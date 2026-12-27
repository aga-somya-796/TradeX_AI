"""
TradeX AI - AI Investment Assistant Pydantic Schemas
Defines request and response data contracts for chat and health endpoints.
"""

from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    """Individual chat message for conversation context."""
    role: str = Field(..., description="Message author role: 'system', 'user', or 'assistant'")
    content: str = Field(..., min_length=1, description="Message text content")


class ChatRequest(BaseModel):
    """User query payload for conversational financial analysis."""
    message: str = Field(..., min_length=1, description="User's natural language question or prompt")
    conversation_id: Optional[str] = Field(None, description="Optional conversation identifier for persistent threads")
    symbol: Optional[str] = Field(None, description="Optional stock ticker context (e.g. AAPL, AMZN, NVDA)")
    context: Optional[Dict[str, Any]] = Field(None, description="Optional raw context dictionary")
    verified_context: Optional[str] = Field(None, description="Verified formatted context string from backend services")
    history: Optional[List[ChatMessage]] = Field(default_factory=list, description="Recent conversation history turns")
    temperature: Optional[float] = Field(None, ge=0.0, le=1.0, description="Sampling temperature override")
    max_tokens: Optional[int] = Field(None, ge=16, le=4096, description="Max response tokens")


class ChatResponse(BaseModel):
    """Structured response returned by the AI Assistant."""
    status: str = Field(..., description="Execution status: 'success', 'service_unavailable', or 'error'")
    response: str = Field(..., description="Assistant response text or operational error notice")
    model_name: str = Field(..., description="Model identifier used for inference")
    model_status: str = Field(..., description="Status: 'ready', 'model_missing', 'ollama_unavailable', 'loading', 'error'")
    conversation_id: Optional[str] = Field(None, description="Echoed or generated conversation ID")
    symbol: Optional[str] = Field(None, description="Stock symbol if applicable")
    generation_duration_sec: float = Field(0.0, description="Wall-clock inference time in seconds")
    context_sources_used: List[str] = Field(default_factory=list, description="List of context sources utilized")
    disclaimer: str = Field(..., description="Mandatory educational paper-trading financial disclaimer")
    error_details: Optional[str] = Field(None, description="Technical diagnostics if status is error or unavailable")
    setup_guidance: Optional[str] = Field(None, description="Actionable terminal command to fix missing model or daemon")


class HealthResponse(BaseModel):
    """Detailed health status of the AI Assistant and its inference backend."""
    status: str = Field(..., description="Service status: 'healthy', 'degraded', or 'offline'")
    service_name: str = Field(..., description="Service name")
    port: int = Field(..., description="Active listening port")
    model_name: str = Field(..., description="Configured target model")
    model_status: str = Field(..., description="'ready', 'model_missing', 'ollama_unavailable', 'loading', 'error'")
    inference_provider: str = Field("Ollama (Local HTTP API)", description="Underlying inference engine")
    ollama_reachable: bool = Field(..., description="Whether Ollama daemon responded on HTTP port")
    ollama_base_url: str = Field(..., description="Ollama endpoint URL")
    installed_models: List[str] = Field(default_factory=list, description="Models currently downloaded in local Ollama library")
    gpu_info: Dict[str, Any] = Field(default_factory=dict, description="Verified hardware GPU detection details")
    last_checked: str = Field(..., description="ISO 8601 timestamp of last health evaluation")
    setup_guidance: Optional[str] = Field(None, description="Command instructions if configuration is incomplete")
