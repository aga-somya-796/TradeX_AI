"""
TradeX AI - Ollama Local Inference Engine
Direct REST interaction with Ollama /api/chat with timeout handling, token budgeting, and streaming support.
"""

import time
import json
import requests
from typing import List, Dict, Any, Tuple, Optional, Generator
from app.config import settings


class OllamaInferenceError(Exception):
    """Base exception for Ollama inference failures."""
    def __init__(self, message: str, status_code: Optional[int] = None, error_type: str = "inference_error"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_type = error_type


class OllamaInferenceEngine:
    """Manages chat inference sessions and streaming via Ollama REST API."""

    def __init__(
        self,
        base_url: str = settings.OLLAMA_BASE_URL,
        model_name: str = settings.MODEL_NAME,
        connect_timeout: float = settings.OLLAMA_CONNECT_TIMEOUT,
        read_timeout: float = settings.OLLAMA_READ_TIMEOUT
    ):
        self.base_url = base_url.rstrip("/")
        self.model_name = model_name
        self.connect_timeout = connect_timeout
        self.read_timeout = read_timeout
        self.session = requests.Session()

    def generate_chat_response(
        self,
        messages: List[Dict[str, str]],
        temperature: Optional[float] = None,
        top_p: Optional[float] = None,
        max_tokens: Optional[int] = None,
        model_override: Optional[str] = None
    ) -> Tuple[str, float]:
        """
        Send chat prompt to Ollama /api/chat and return complete generated text.
        """
        model = model_override or self.model_name
        temp = temperature if temperature is not None else settings.DEFAULT_TEMPERATURE
        p = top_p if top_p is not None else settings.DEFAULT_TOP_P
        tokens = max_tokens if max_tokens is not None else settings.DEFAULT_MAX_TOKENS

        payload = {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": temp,
                "top_p": p,
                "num_predict": tokens
            }
        }

        endpoint = f"{self.base_url}/api/chat"
        start_time = time.perf_counter()

        try:
            resp = self.session.post(
                endpoint,
                json=payload,
                timeout=(self.connect_timeout, self.read_timeout)
            )
        except requests.exceptions.ConnectionError as ce:
            raise OllamaInferenceError(
                message=f"Cannot connect to Ollama at {self.base_url}. Daemon may be offline.",
                error_type="ollama_unavailable"
            ) from ce
        except requests.exceptions.Timeout as te:
            raise OllamaInferenceError(
                message=f"Ollama inference timed out after {self.read_timeout}s.",
                error_type="timeout"
            ) from te
        except Exception as e:
            raise OllamaInferenceError(
                message=f"Unexpected transport failure: {type(e).__name__} - {str(e)}",
                error_type="transport_error"
            ) from e

        duration = round(time.perf_counter() - start_time, 3)

        if resp.status_code != 200:
            error_body = resp.text[:250]
            if resp.status_code == 404 or "not found" in error_body.lower():
                raise OllamaInferenceError(
                    message=f"Model '{model}' not found in Ollama. Please run: ollama pull {model}",
                    status_code=resp.status_code,
                    error_type="model_missing"
                )
            raise OllamaInferenceError(
                message=f"Ollama returned HTTP {resp.status_code}: {error_body}",
                status_code=resp.status_code,
                error_type="api_error"
            )

        try:
            data = resp.json()
        except Exception as e:
            raise OllamaInferenceError(
                message=f"Failed to parse Ollama JSON response: {str(e)}",
                error_type="invalid_response"
            ) from e

        message_obj = data.get("message", {})
        content = message_obj.get("content", "").strip()

        if not content:
            raise OllamaInferenceError(
                message="Ollama returned an empty response.",
                error_type="empty_response"
            )

        return content, duration

    def stream_chat_response(
        self,
        messages: List[Dict[str, str]],
        temperature: Optional[float] = None,
        top_p: Optional[float] = None,
        max_tokens: Optional[int] = None,
        model_override: Optional[str] = None
    ) -> Generator[str, None, None]:
        """
        Stream chat response token-by-token from Ollama /api/chat.
        Yields text chunks as they arrive from the local LLM.
        """
        model = model_override or self.model_name
        temp = temperature if temperature is not None else settings.DEFAULT_TEMPERATURE
        p = top_p if top_p is not None else settings.DEFAULT_TOP_P
        tokens = max_tokens if max_tokens is not None else settings.DEFAULT_MAX_TOKENS

        payload = {
            "model": model,
            "messages": messages,
            "stream": True,
            "options": {
                "temperature": temp,
                "top_p": p,
                "num_predict": tokens
            }
        }

        endpoint = f"{self.base_url}/api/chat"

        try:
            resp = self.session.post(
                endpoint,
                json=payload,
                stream=True,
                timeout=(self.connect_timeout, self.read_timeout)
            )

            if resp.status_code != 200:
                error_text = resp.text[:200]
                yield f"[ERROR: Ollama returned HTTP {resp.status_code}: {error_text}]"
                return

            for line in resp.iter_lines(decode_unicode=True):
                if line:
                    try:
                        chunk = json.loads(line)
                        content = chunk.get("message", {}).get("content", "")
                        if content:
                            yield content
                        if chunk.get("done", False):
                            break
                    except json.JSONDecodeError:
                        continue

        except Exception as e:
            yield f"\n[STREAM ERROR: {type(e).__name__} - {str(e)}]"


inference_engine = OllamaInferenceEngine()
