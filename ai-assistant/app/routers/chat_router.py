"""
TradeX AI - Conversational Assistant Router
API routes handling user investment inquiries with both standard and progressive streaming responses.
"""

from fastapi import APIRouter, status
from fastapi.responses import StreamingResponse
from app.schemas.chat_schema import ChatRequest, ChatResponse
from app.services.chat_service import chat_service

router = APIRouter(prefix="/api/assistant", tags=["Assistant"])


@router.post("/chat", response_model=ChatResponse, status_code=status.HTTP_200_OK)
def chat_endpoint(request: ChatRequest) -> ChatResponse:
    """
    Receives user query, coordinates verified context, and returns complete structured response.
    """
    return chat_service.handle_chat_request(request)


@router.post("/chat/stream")
def chat_stream_endpoint(request: ChatRequest):
    """
    Streaming endpoint emitting progressive text chunks via Server-Sent Events (SSE).
    """
    def event_generator():
        for chunk in chat_service.stream_chat_request(request):
            yield chunk

    return StreamingResponse(event_generator(), media_type="text/plain; charset=utf-8")
