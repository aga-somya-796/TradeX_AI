"""
TradeX AI - Stage 3 & Stage 4 Verification Test Suite
Tests configuration, schemas, health probes, Ollama offline handling,
model detection, error isolation, route registrations, and Qwen inference integration.
"""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock

# Add ai-assistant directory to sys.path
BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from app.config import settings
from app.schemas.chat_schema import ChatRequest, ChatResponse, HealthResponse
from app.model.model_loader import OllamaRuntimeInspector, detect_gpu_info, inspector
from app.model.inference import OllamaInferenceEngine, OllamaInferenceError
from app.prompts.system_prompt import build_system_prompt, MANDATORY_DISCLAIMER
from app.services.chat_service import ChatService
from app.routers.health_router import root_health, assistant_detailed_health
from app.routers.chat_router import chat_endpoint
from app.main import app, root


class TestStage3And4Implementation(unittest.TestCase):
    """Rigorous verification suite for Stage 3 & Stage 4 requirements."""

    def test_01_configuration_loaded(self):
        """Verify configuration parameters and defaults."""
        self.assertEqual(settings.PORT, 8001)
        self.assertEqual(settings.MODEL_NAME, "qwen2.5:3b")
        self.assertTrue(settings.OLLAMA_BASE_URL.startswith("http"))
        self.assertGreater(settings.OLLAMA_CONNECT_TIMEOUT, 0)
        self.assertGreater(settings.OLLAMA_READ_TIMEOUT, 0)

    def test_02_gpu_detection_verified(self):
        """Verify GPU hardware detection reports factual data via nvidia-smi without hallucination."""
        gpu_info = detect_gpu_info()
        self.assertIn("detected", gpu_info)
        self.assertIn("gpu_name", gpu_info)
        self.assertIn("note", gpu_info)
        self.assertIsInstance(gpu_info["detected"], bool)
        if gpu_info["detected"]:
            self.assertIn("NVIDIA", gpu_info["gpu_name"])
            self.assertGreater(gpu_info["vram_mb"], 0)

    def test_03_system_prompt_integrity(self):
        """Verify system prompt enforces anti-hallucination and educational boundaries."""
        prompt = build_system_prompt()
        self.assertIn("TradeX AI Financial Investment Assistant", prompt)
        self.assertIn("STRICT OPERATIONAL RULES", prompt)
        self.assertIn("Zero Fabricated Data", prompt)
        self.assertIn("Simulated Paper-Trading Context", prompt)
        self.assertIn("Disclaimer", MANDATORY_DISCLAIMER)

    def test_04_schema_validation(self):
        """Verify Pydantic request and response contracts."""
        req = ChatRequest(message="Explain moving averages", symbol="AMZN")
        self.assertEqual(req.message, "Explain moving averages")
        self.assertEqual(req.symbol, "AMZN")

        # Verify empty message validation
        with self.assertRaises(Exception):
            ChatRequest(message="")

    def test_05_root_endpoint_and_route_table(self):
        """Verify root metadata endpoint and required FastAPI route registrations."""
        res = root()
        self.assertEqual(res["target_model"], "qwen2.5:3b")
        self.assertEqual(res["health_check"], "/api/assistant/health")

        # Verify FastAPI application route table
        registered_paths = []
        for route in app.routes:
            if hasattr(route, "path"):
                registered_paths.append(route.path)
            elif hasattr(route, "original_router"):
                for sub in route.original_router.routes:
                    registered_paths.append(getattr(sub, "path", ""))

        self.assertIn("/", registered_paths)
        self.assertIn("/health", registered_paths)
        self.assertIn("/api/assistant/health", registered_paths)
        self.assertIn("/api/assistant/chat", registered_paths)

    def test_06_health_endpoints_when_ollama_offline(self):
        """Verify health endpoint reports honest status when Ollama is offline."""
        with patch.object(OllamaRuntimeInspector, "check_ollama_alive", return_value=(False, "Connection refused")):
            test_inspector = OllamaRuntimeInspector()
            status_data = test_inspector.evaluate_status()
            self.assertEqual(status_data["model_status"], "ollama_unavailable")
            self.assertFalse(status_data["ollama_reachable"])
            self.assertIn("ollama serve", status_data["setup_guidance"])

            # Test route handlers
            with patch("app.routers.health_router.inspector", test_inspector):
                h_root = root_health()
                self.assertEqual(h_root["model_status"], "ollama_unavailable")
                self.assertFalse(h_root["ollama_reachable"])

                h_detailed = assistant_detailed_health()
                self.assertEqual(h_detailed.model_status, "ollama_unavailable")
                self.assertFalse(h_detailed.ollama_reachable)

    def test_07_health_endpoints_when_model_missing(self):
        """Verify detection when Ollama is running but target model is not downloaded."""
        with patch.object(OllamaRuntimeInspector, "check_ollama_alive", return_value=(True, None)):
            with patch.object(OllamaRuntimeInspector, "list_installed_models", return_value=["llama3:latest", "mistral:latest"]):
                test_inspector = OllamaRuntimeInspector()
                status_data = test_inspector.evaluate_status()
                self.assertEqual(status_data["model_status"], "model_missing")
                self.assertTrue(status_data["ollama_reachable"])
                self.assertIn("ollama pull qwen2.5:3b", status_data["setup_guidance"])

    def test_08_chat_graceful_standby_when_offline(self):
        """Verify chat service never crashes and returns structured fallback instructions when Ollama is offline."""
        mock_inspector = MagicMock()
        mock_inspector.evaluate_status.return_value = {
            "status": "offline",
            "model_status": "ollama_unavailable",
            "error_details": "Connection refused on http://127.0.0.1:11434",
            "setup_guidance": "ollama serve"
        }

        service = ChatService()
        service.inspector = mock_inspector

        req = ChatRequest(message="What is the difference between bullish and bearish?")
        resp = service.handle_chat_request(req)

        self.assertEqual(resp.status, "service_unavailable")
        self.assertEqual(resp.model_status, "ollama_unavailable")
        self.assertIn("ollama serve", resp.response)
        self.assertIn(MANDATORY_DISCLAIMER, resp.disclaimer)
        self.assertEqual(resp.generation_duration_sec, 0.0)

    def test_09_chat_inference_success(self):
        """Verify chat service when Ollama successfully responds."""
        mock_inspector = MagicMock()
        mock_inspector.evaluate_status.return_value = {
            "status": "healthy",
            "model_status": "ready",
            "ollama_reachable": True,
            "installed_models": ["qwen2.5:3b"],
            "target_model": "qwen2.5:3b"
        }

        mock_engine = MagicMock()
        mock_engine.generate_chat_response.return_value = (
            "Bullish means expecting asset prices to rise, while bearish means expecting prices to fall.",
            0.85
        )

        service = ChatService()
        service.inspector = mock_inspector
        service.engine = mock_engine

        req = ChatRequest(message="Explain bullish vs bearish", symbol="AAPL")
        resp = service.handle_chat_request(req)

        self.assertEqual(resp.status, "success")
        self.assertEqual(resp.model_status, "ready")
        self.assertIn("Bullish means", resp.response)
        self.assertEqual(resp.generation_duration_sec, 0.85)
        self.assertEqual(resp.symbol, "AAPL")

    def test_10_unverified_context_labeled(self):
        """Verify client-supplied context is explicitly labeled as unverified in Stage 4."""
        mock_inspector = MagicMock()
        mock_inspector.evaluate_status.return_value = {"model_status": "ready"}

        mock_engine = MagicMock()
        mock_engine.generate_chat_response.return_value = ("Analysis with context", 0.5)

        service = ChatService()
        service.inspector = mock_inspector
        service.engine = mock_engine

        client_ctx = {"claimed_price": 240.50, "note": "untrusted client data"}
        req = ChatRequest(message="Analyze AAPL", symbol="AAPL", context=client_ctx)
        resp = service.handle_chat_request(req)

        self.assertIn("client_unverified_payload", resp.context_sources_used)
        call_args = mock_engine.generate_chat_response.call_args[1]["messages"]
        system_msgs = [m["content"] for m in call_args if m["role"] == "system"]
        self.assertTrue(any("UNVERIFIED" in m for m in system_msgs))

    def test_11_inference_error_isolation(self):
        """Verify inference timeouts and network transport errors do not crash service."""
        mock_inspector = MagicMock()
        mock_inspector.evaluate_status.return_value = {"model_status": "ready"}

        mock_engine = MagicMock()
        mock_engine.generate_chat_response.side_effect = OllamaInferenceError(
            message="Ollama inference timed out after 60s.",
            error_type="timeout"
        )

        service = ChatService()
        service.inspector = mock_inspector
        service.engine = mock_engine

        req = ChatRequest(message="Perform heavy analysis")
        resp = service.handle_chat_request(req)

        self.assertEqual(resp.status, "error")
        self.assertIn("timed out", resp.response)

    def test_12_live_runtime_status(self):
        """
        Verify live inspector accurately probes real system state without crashing.
        Reports whether Ollama is alive or offline and verifies honest reporting.
        """
        real_status = inspector.evaluate_status()
        self.assertIn(real_status["model_status"], ["ready", "model_missing", "ollama_unavailable", "error"])
        self.assertIn("gpu_info", real_status)
        self.assertIn("last_checked", real_status)


if __name__ == "__main__":
    unittest.main(verbosity=2)
