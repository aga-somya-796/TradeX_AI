"""
TradeX AI - Chat Orchestration Service
Validates requests, prepares multi-turn history and verified context, checks model availability,
and executes complete or streamed inference.
"""

import uuid
from typing import Dict, Any, List, Generator, Tuple
from app.config import settings
from app.schemas.chat_schema import ChatRequest, ChatResponse
from app.model.model_loader import inspector
from app.model.inference import inference_engine, OllamaInferenceError
from app.prompts.system_prompt import build_system_prompt, MANDATORY_DISCLAIMER


class ChatService:
    """Coordinates chat operations, conversation history, context grounding, and handles fallback states."""

    def __init__(self):
        self.inspector = inspector
        self.engine = inference_engine

    def _prepare_messages(self, request: ChatRequest) -> Tuple[List[Dict[str, str]], List[str]]:
        """Helper to assemble verified system prompt, history, and user message."""
        context_sources: List[str] = []

        verified_text = ""
        if request.verified_context and request.verified_context.strip():
            verified_text = request.verified_context.strip()
            context_sources.append("verified_tradex_system_context")
        elif request.context:
            context_sources.append("client_context_payload")
            verified_text = str(request.context)

        system_content = build_system_prompt(verified_context=verified_text)
        messages = [
            {"role": "system", "content": system_content}
        ]

        if request.history and len(request.history) > 0:
            recent_history = request.history[-8:]
            for msg in recent_history:
                if msg.role in ("user", "assistant") and msg.content and msg.content.strip():
                    messages.append({
                        "role": msg.role,
                        "content": msg.content.strip()
                    })
            context_sources.append(f"conversation_history_{len(recent_history)}_turns")

        messages.append({"role": "user", "content": request.message.strip()})
        return messages, context_sources

    def handle_chat_request(self, request: ChatRequest) -> ChatResponse:
        """
        Processes an incoming user query.
        Guarantees complete generation with high max_tokens limit to prevent premature sentence truncation.
        """
        conversation_id = request.conversation_id or str(uuid.uuid4())

        # 1. Evaluate runtime and model state
        eval_result = self.inspector.evaluate_status()
        model_status = eval_result["model_status"]

        if model_status in ("ollama_unavailable", "model_missing"):
            setup_cmd = eval_result.get("setup_guidance") or f"ollama pull {settings.MODEL_NAME}"
            error_details = eval_result.get("error_details")

            fallback_explanation = (
                f"⚠️ TradeX AI Assistant is currently in standby mode.\n\n"
                f"**Engine Status**: `{model_status}`\n"
                f"**Target Model**: `{settings.MODEL_NAME}`\n\n"
                f"**Setup Required**:\n"
                f"1. Make sure Ollama is installed and running (`ollama serve` or open the Ollama app).\n"
                f"2. Run the following command in your terminal to download the model:\n"
                f"   ```bash\n   {setup_cmd}\n   ```\n\n"
                f"Once completed, TradeX AI will automatically connect for live inference."
            )

            return ChatResponse(
                status="service_unavailable",
                response=fallback_explanation,
                model_name=settings.MODEL_NAME,
                model_status=model_status,
                conversation_id=conversation_id,
                symbol=request.symbol,
                generation_duration_sec=0.0,
                context_sources_used=[],
                disclaimer=MANDATORY_DISCLAIMER,
                error_details=error_details,
                setup_guidance=setup_cmd
            )

        messages, context_sources = self._prepare_messages(request)

        # 2. Execute full inference with generous token budget (defaults to 2048)
        target_tokens = request.max_tokens if request.max_tokens is not None else settings.DEFAULT_MAX_TOKENS

        try:
            generated_text, duration = self.engine.generate_chat_response(
                messages=messages,
                temperature=request.temperature,
                max_tokens=target_tokens
            )

            return ChatResponse(
                status="success",
                response=generated_text,
                model_name=settings.MODEL_NAME,
                model_status="ready",
                conversation_id=conversation_id,
                symbol=request.symbol,
                generation_duration_sec=duration,
                context_sources_used=context_sources,
                disclaimer=MANDATORY_DISCLAIMER,
                error_details=None,
                setup_guidance=None
            )

        except OllamaInferenceError as oie:
            return ChatResponse(
                status="error",
                response=f"Inference error encountered: {oie.message}",
                model_name=settings.MODEL_NAME,
                model_status=oie.error_type if oie.error_type in ("ollama_unavailable", "model_missing") else "error",
                conversation_id=conversation_id,
                symbol=request.symbol,
                generation_duration_sec=0.0,
                context_sources_used=context_sources,
                disclaimer=MANDATORY_DISCLAIMER,
                error_details=oie.message,
                setup_guidance=f"ollama pull {settings.MODEL_NAME}" if oie.error_type == "model_missing" else None
            )

    def stream_chat_request(self, request: ChatRequest) -> Generator[str, None, None]:
        """
        Streams chat chunks progressively as generated by Ollama.
        """
        eval_result = self.inspector.evaluate_status()
        model_status = eval_result["model_status"]

        if model_status in ("ollama_unavailable", "model_missing"):
            setup_cmd = eval_result.get("setup_guidance") or f"ollama pull {settings.MODEL_NAME}"
            yield f"⚠️ TradeX AI Assistant is in standby mode ({model_status}). Please run `{setup_cmd}`."
            return

        messages, _ = self._prepare_messages(request)
        target_tokens = request.max_tokens if request.max_tokens is not None else settings.DEFAULT_MAX_TOKENS

        for chunk in self.engine.stream_chat_response(
            messages=messages,
            temperature=request.temperature,
            max_tokens=target_tokens
        ):
            yield chunk


chat_service = ChatService()
