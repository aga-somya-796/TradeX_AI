# TradeX AI — System Architecture & Design Specification

## 1. System Overview
**TradeX AI** is an AI-powered stock market learning, analysis, and virtual paper trading platform developed as a BTech final-year capstone project. The system bridges modern financial technology with machine learning, deep learning, and generative AI.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Client Browser                                │
│                     React 18 + Vite + Tailwind CSS                      │
└───────────────────▲─────────────────────────────▲───────────────────────┘
                    │ REST / WS                   │ REST
                    ▼                             ▼
┌───────────────────────────────────────┐ ┌───────────────────────────────┐
│          Main Node.js Backend         │ │        ML Python Service      │
│         Express REST API (:5000)      │ │        FastAPI (:8000)        │
├───────────────────────────────────────┤ ├───────────────────────────────┤
│ • Authentication & User Profiles      │ │ • Scikit-learn Preprocessing  │
│ • Paper Trading Engine & Orders       │ │ • XGBoost Trend Classifier    │
│ • Portfolio Ledger & History          │ │ • PyTorch LSTM Sequencer      │
│ • MongoDB & Mongoose Persistence      │ │ • Quantitative Metrics        │
└───────────────────▲───────────────────┘ └───────────────────────────────┘
                    │
                    ▼ REST
┌───────────────────────────────────────┐
│         AI Assistant Service          │
│            FastAPI (:8001)            │
├───────────────────────────────────────┤
│ • Qwen2.5-3B-Instruct Model           │
│ • Hugging Face Transformers & PEFT    │
│ • Financial RAG & Explanations        │
└───────────────────────────────────────┘
```

## 2. Core Service Isolation Principle
To maintain strict modularity and prevent dependency conflicts (e.g. C++ extensions, CUDA binaries, Hugging Face runtime requirements):
1. **Node.js Express Backend** (`backend/`): Orchestrates business logic, accounts, trades, and MongoDB persistence.
2. **Machine Learning Service** (`ml-service/`): Isolated in `ml-service/.venv/`. Houses XGBoost and **PyTorch LSTM** exclusively. TensorFlow and Keras are strictly forbidden.
3. **AI Investment Assistant** (`ai-assistant/`): Isolated in `ai-assistant/.venv/`. Houses the Qwen2.5-3B-Instruct model, tokenizers, and LoRA adapters.
4. **React Frontend** (`frontend/`): Lightweight, terminal-inspired financial UI free of heavy glowing SaaS decorations.

## 3. Communication Strategy
- **Client to Backend**: RESTful JSON APIs for auth, paper trading, and user portfolio tracking.
- **Client to ML / AI Services**: Direct high-throughput inference endpoints (FastAPI) or proxied via the Node.js backend.
- **WebSocket Streaming**: Prepared for live tick price broadcasts in Part 4.

