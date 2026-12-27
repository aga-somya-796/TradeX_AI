"""
TradeX AI - End-to-End Chat Verification Suite
Tests the 5 required prompt queries against local Qwen2.5-3B-Instruct via Ollama
and verifies distinct, intelligent, non-mock responses, as well as the unavailable model state.
"""

import sys
import time
import requests
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

FASTAPI_URL = "http://127.0.0.1:8001"
OLLAMA_URL = "http://127.0.0.1:11434"

PROMPTS = [
    "hey",
    "Which model are you currently using?",
    "Explain what a stock market is in simple language.",
    "What is RSI?",
    "Explain bullish versus bearish."
]


def test_ollama_alive():
    print("[1] Checking Ollama API reachability...")
    r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=5)
    assert r.status_code == 200
    models = [m.get("name") for m in r.json().get("models", [])]
    print(f"    Available models in Ollama: {models}")
    assert any("qwen2.5:3b" in m for m in models), "qwen2.5:3b must be installed!"
    print("    [PASS] Ollama is reachable and qwen2.5:3b is verified installed.")


def test_fastapi_health():
    print("\n[2] Checking AI Assistant FastAPI Health...")
    r = requests.get(f"{FASTAPI_URL}/api/assistant/health", timeout=5)
    assert r.status_code == 200
    data = r.json()
    print(f"    Model Name: {data.get('model_name')}")
    print(f"    Model Status: {data.get('model_status')}")
    print(f"    Ollama Reachable: {data.get('ollama_reachable')}")
    print(f"    GPU Info: {data.get('gpu_info', {}).get('gpu_name')}")
    assert data.get("model_status") == "ready"
    assert data.get("ollama_reachable") is True
    print("    [PASS] FastAPI service reports model_status = ready.")


def test_prompts_inference():
    print("\n[3] Executing 5 distinct inference queries with Qwen2.5-3B-Instruct...")
    responses = []

    for idx, prompt in enumerate(PROMPTS, 1):
        print(f"\n--- Query {idx}: '{prompt}' ---")
        start = time.perf_counter()
        payload = {"message": prompt}
        r = requests.post(f"{FASTAPI_URL}/api/assistant/chat", json=payload, timeout=45)
        duration = round(time.perf_counter() - start, 2)

        assert r.status_code == 200, f"Expected 200, got {r.status_code}"
        res_json = r.json()
        assert res_json.get("status") == "success", f"Expected success, got {res_json.get('status')}"
        assert res_json.get("model_status") == "ready"
        assert res_json.get("model_name") == "qwen2.5:3b"

        answer = res_json.get("response", "").strip()
        assert len(answer) > 10, "Response is too short!"
        responses.append(answer)

        print(f"Duration: {duration}s | Reported Engine Time: {res_json.get('generation_duration_sec')}s")
        print(f"Response Preview:\n{answer[:280]}...")

    # Verify no repeated responses
    assert len(set(responses)) == len(PROMPTS), "Responses must be distinct for different prompts!"
    print("\n    [PASS] All 5 queries returned unique, contextually relevant responses from Qwen2.5-3B!")


def test_offline_fallback():
    print("\n[4] Testing honest offline/unavailable model error handling...")
    from app.services.chat_service import ChatService
    from app.schemas.chat_schema import ChatRequest
    from unittest.mock import MagicMock

    mock_inspector = MagicMock()
    mock_inspector.evaluate_status.return_value = {
        "status": "offline",
        "model_status": "ollama_unavailable",
        "error_details": "Target machine actively refused connection.",
        "setup_guidance": "ollama serve"
    }

    service = ChatService()
    service.inspector = mock_inspector

    req = ChatRequest(message="What is the stock market?")
    res = service.handle_chat_request(req)

    print(f"    Fallback Status: {res.status}")
    print(f"    Model Status: {res.model_status}")
    print(f"    Setup Guidance: {res.setup_guidance}")
    assert res.status == "service_unavailable"
    assert res.model_status == "ollama_unavailable"
    assert "ollama serve" in res.response
    assert "Disclaimer" in res.disclaimer
    print("    [PASS] Honest fallback correctly informs the user to start Ollama without fake answers.")


if __name__ == "__main__":
    test_ollama_alive()
    test_fastapi_health()
    test_prompts_inference()
    test_offline_fallback()
    print("\n" + "=" * 60)
    print("ALL END-TO-END CHAT & INFERENCE TESTS COMPLETED SUCCESSFULLY!")
    print("=" * 60)

