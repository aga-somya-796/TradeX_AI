# TradeX AI - AI Investment Assistant Service (Part 9)

Conversational financial intelligence, educational stock query resolution, and investment tutoring for the TradeX AI platform powered by **Qwen2.5-3B-Instruct** via local **Ollama** inference.

---

## Architecture Overview

```
Frontend (React 5173) ──> Express Backend (Port 5000) ──> FastAPI Assistant (Port 8001) ──> Ollama (Port 11434)
                                                                                             └── Qwen2.5-3B
```

* **Target Model**: `qwen2.5:3b` (~2.0–2.3 GB VRAM in 4-bit quantized GGUF format).
* **Inference Runtime**: Ollama Local REST API (`http://127.0.0.1:11434/api/chat`).
* **Hardware Target**: NVIDIA GeForce RTX 3050 6GB Laptop GPU (automatic layer offloading) with CPU fallback.
* **Resilience**: Standby mode with actionable guidance when Ollama daemon or model weights are offline.

---

## 1. Prerequisites & Ollama Installation

### Install Ollama
Download and install Ollama from [ollama.com](https://ollama.com/download/windows).

### Download the Qwen2.5-3B Model
Open your terminal (PowerShell or CMD) and run:
```bash
ollama pull qwen2.5:3b
```

### Start the Ollama Server
If not already running as a Windows background task, start it manually:
```bash
ollama serve
```
Verify the daemon is running by opening `http://127.0.0.1:11434` in your browser or running:
```bash
ollama list
```

---

## 2. Python Environment Setup

The AI Assistant maintains an isolated environment inside `ai-assistant/.venv/`.

### Windows PowerShell:
```powershell
cd ai-assistant
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

---

## 3. Starting the FastAPI Microservice

To run the assistant service on port `8001`:

```powershell
cd ai-assistant
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

---

## 4. API Endpoints

### 1. Root & Health Check
* **Standard Health**:
  ```http
  GET http://127.0.0.1:8001/health
  ```
  Returns:
  ```json
  {
    "status": "success",
    "service": "TradeX AI Investment Assistant",
    "version": "1.0.0",
    "port": 8001,
    "model_status": "ready",
    "target_model": "qwen2.5:3b",
    "ollama_reachable": true,
    "gpu_detected": true
  }
  ```

* **Detailed Assistant Health**:
  ```http
  GET http://127.0.0.1:8001/api/assistant/health
  ```
  Reports Ollama reachability, installed model tags, verified GPU hardware detection via `nvidia-smi`, and setup guidance if offline.

### 2. Conversational Chat
* **Chat Endpoint**:
  ```http
  POST http://127.0.0.1:8001/api/assistant/chat
  Content-Type: application/json
  ```
  **Request Body**:
  ```json
  {
    "message": "What is the difference between a bullish and bearish trend?",
    "conversation_id": "optional-uuid",
    "symbol": "AAPL"
  }
  ```

  **Response Body**:
  ```json
  {
    "status": "success",
    "response": "In financial markets, a bullish trend represents...",
    "model_name": "qwen2.5:3b",
    "model_status": "ready",
    "conversation_id": "...",
    "symbol": "AAPL",
    "generation_duration_sec": 1.42,
    "context_sources_used": [],
    "disclaimer": "Disclaimer: TradeX AI provides educational market analytics..."
  }
  ```

---

## 5. Troubleshooting & Status Codes

| `model_status` | Cause | Resolution |
| :--- | :--- | :--- |
| `ready` | Model downloaded and Ollama daemon running | Service is operational. |
| `model_missing` | Ollama is running, but `qwen2.5:3b` is not installed | Run `ollama pull qwen2.5:3b` |
| `ollama_unavailable` | Ollama background daemon is stopped | Run `ollama serve` or open Ollama app |
| `error` | Timeout or unhandled exception during generation | Inspect `ai-assistant` terminal logs |
