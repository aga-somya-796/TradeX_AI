# TradeX AI – Technical Architecture Specification

**Project Title**: TradeX AI – AI-Powered Stock Market Analysis, Learning, and Paper Trading Platform  
**Department**: Computer Science & Engineering (Artificial Intelligence & Machine Learning)  
**Institution**: Shri Ram Murti Smarak College of Engineering & Technology, Bareilly (SRMS CET)  
**Document Version**: 2.0 (Post-Part 9 Verification)

---

## 1. System Overview

TradeX AI is an integrated, multi-tier financial intelligence and simulated trading platform. It bridges the gap between raw financial market data, quantitative machine learning forecasting, local conversational artificial intelligence, and risk-free experiential paper trading.

```
+----------------------------------------------------------------------------------------------------+
|                                    PRESENTATION TIER (PORT 5173)                                  |
|                                       React 18 + Vite + Tailwind CSS                               |
|   - Dashboard (Overview, Indices)             - AI Analyzer (Features, XGBoost, LSTM, Ensemble)    |
|   - Stock Search & Live Tickers               - AI Assistant Chat (Qwen2.5-3B Local LLM)           |
|   - Stock Details & Technical Charts          - Portfolio & Transaction History                    |
|   - Watchlist Management                      - Virtual Buy/Sell Order Modal                       |
+-------------------------------------------------+--------------------------------------------------+
                                                  | HTTP REST + JSON (withCredentials / JWT Cookie)
                                                  v
+----------------------------------------------------------------------------------------------------+
|                                      BACKEND GATEWAY (PORT 5000)                                   |
|                                         Node.js + Express.js                                       |
|   - Authentication Middleware (JWT / Bcrypt)    - Market Proxy & Finnhub Integration               |
|   - Paper Trading Engine & Order Validation    - Analysis Job Tracking & Status Polling            |
|   - Portfolio P&L & Holdings Calculator        - AI Assistant Forwarding Proxy                     |
+----------------------+--------------------------+----------------------------+---------------------+
                       |                          |                            |
       Mongoose ODM    |      HTTP REST (8000)    |           HTTP REST (8001) |
                       v                          v                            v
+-----------------------------+  +-------------------------------+  +--------------------------------+
|       PERSISTENCE TIER      |  |     ML MICROSERVICE (8000)    |  |   AI ASSISTANT SERVICE (8001)  |
|           MongoDB           |  |       FastAPI + Python        |  |        FastAPI + Python        |
|  - Users                    |  |  - yfinance Downloader        |  |  - Prompt Builder              |
|  - Portfolios               |  |  - 30-Feature Preprocessor    |  |  - System Guardrails           |
|  - Holdings                 |  |  - XGBoost Regressors (CUDA)  |  |  - Ollama REST Client          |
|  - Transactions             |  |  - PyTorch LSTM (Seq=60)      |  |  - Standby / Fallback Engine   |
|  - Watchlists               |  |  - Hybrid Ensemble (Val-Opt)  |  +---------------+----------------+
|  - AnalysisJobs             |  |  - Model Comparator           |                  | HTTP (11434)
|  - PredictionHistory        |  +-------------------------------+                  v
+-----------------------------+                                     +--------------------------------+
                                                                    |     LOCAL LLM ENGINE (11434)   |
                                                                    |             Ollama             |
                                                                    |  - Model: qwen2.5:3b (GGUF Q4) |
                                                                    |  - NVIDIA RTX 3050 6GB GPU     |
                                                                    +--------------------------------+
```

---

## 2. Component Architecture Breakdown

### 2.1 Presentation Tier (`frontend/`)
* **Technology Stack**: React 18, Vite 5, Tailwind CSS 3, Lucide React, Axios.
* **Core Responsibilities**:
  1. **Reactive UI Components**: Modular component library featuring custom Cards, Badges, Modals, Tabs, Stat Cards, and Alert banners.
  2. **Live Data Visualization**: Real-time stock quotes, candlestick/line chart displays, feature correlation bars, and prediction confidence indicators.
  3. **State Management**: Local component state paired with centralized service abstractions (`marketService`, `portfolioService`, `tradingService`, `mlService`, `aiService`).
  4. **Security & Session**: Axios instance configured with `withCredentials: true` to seamlessly transmit HTTP-only JWT cookies without exposing security tokens to client JavaScript.

### 2.2 Application & Business Logic Tier (`backend/`)
* **Technology Stack**: Node.js 18+, Express.js 4, Mongoose 8, Helmet, CORS, Cookie-Parser.
* **Core Responsibilities**:
  1. **Authentication & Session**: Secure user registration, password hashing via `bcryptjs` (salt rounds = 10), stateless JWT generation stored in HTTP-only, SameSite cookies.
  2. **Paper Trading Engine**: Real-time virtual order execution for market orders. Computes weighted average cost basis on Buy orders and calculates realized Profit/Loss on Sell orders. Prevents negative balances and overselling.
  3. **Service Gateway**: Proxies incoming requests to downstream microservices (ML Service on port 8000, AI Assistant on port 8001), shielding backend microservice topology from public exposure.
  4. **Analysis Job Orchestrator**: Creates and polls background asynchronous data download and training jobs (`AnalysisJob` schema) with heartbeat tracking and stale job timeouts.

### 2.3 Machine Learning Microservice (`ml-service/`)
* **Technology Stack**: Python 3.11, FastAPI, Uvicorn, Pandas, NumPy, Scikit-learn, XGBoost, PyTorch.
* **Core Modules**:
  1. **`data_collector/`**: Automated OHLCV historical dataset ingestion via `yfinance` with multi-tier sanity validation, multi-index column flattening, and timestamp sorting.
  2. **`preprocessing/`**: 30-feature technical indicator engineering (SMA, EMA, RSI, MACD, returns, historical volatility, lag variables). Generates chronological train (70%), validation (15%), test (15%), and 1-period inference splits.
  3. **`xgboost_module/`**: Dual-head XGBoost regressor (Close head and Return head) utilizing CUDA acceleration (`tree_method="hist"`, `device="cuda"`).
  4. **`lstm_module/`**: PyTorch Deep LSTM recurrent neural network operating on sliding sequence windows of 60 lookback candles.
  5. **`ensemble/`**: Hybrid meta-model that computes validation MSE-minimizing weights ($w_{xgb}, w_{lstm}$) strictly bounded to $[0.05, 0.95]$ without test set leakage.
  6. **`model_comparator/`**: Side-by-side benchmarking evaluating XGBoost, LSTM, Hybrid Ensemble, and Naive Persistence Baseline ($P_{t+1} = P_t$).

### 2.4 Conversational AI Assistant Microservice (`ai-assistant/`)
* **Technology Stack**: Python 3.11, FastAPI, Uvicorn, Pydantic v2, Requests.
* **Core Modules**:
  1. **`app/model/model_loader.py`**: Probes Ollama `/api/tags` and verifies `qwen2.5:3b` presence; detects NVIDIA GPU via `nvidia-smi`.
  2. **`app/model/inference.py`**: Robust REST client communicating with Ollama `/api/chat` with configurable timeouts and error isolation.
  3. **`app/prompts/system_prompt.py`**: Anti-hallucination system prompt enforcing financial education boundaries, probabilistic uncertainty, zero fabricated figures, and paper-trading context.
  4. **`app/services/chat_service.py`**: Evaluates model availability; provides honest standby guidance if Ollama or weights are offline; tags user-supplied context as unverified.

---

## 3. Data Flow Architectures

### 3.1 Data Flow Diagram (DFD Level 0 - Context Level)

```
                     +---------------------------------------+
                     |         External Market APIs          |
                     |  - Finnhub (Quotes & Profiles)        |
                     |  - Yahoo Finance (Historical OHLCV)   |
                     +-------------------+-------------------+
                                         |
                       Market Data Feed  |
                                         v
+------------------+           +-------------------+           +-------------------+
|                  |  HTTP     |                   |  MongoDB  |                   |
|   User / Client  |<--------->|     TradeX AI     |<--------->|  MongoDB Database |
|   (Web Browser)  |  Requests |     Platform      |  Queries  |  (Users, Orders,  |
|                  |           |                   |           |   Portfolios)     |
+------------------+           +---------+---------+           +-------------------+
                                         |
                                         | Local REST
                                         v
                               +-------------------+
                               |   Local Ollama    |
                               |    Qwen2.5-3B     |
                               +-------------------+
```

### 3.2 Data Flow Diagram (DFD Level 1 - Detailed Functional Flow)

```
[User Browser]
       |
       | 1. Submit Credentials
       v
(1.0 Auth Controller) ----> [Users Collection]
       |
       | 2. Set HTTP-Only Cookie
       v
(2.0 Dashboard / Search) --> (Market Proxy) --> [Finnhub API]
       |
       | 3. Request AI Stock Analysis
       v
(3.0 Analysis Controller) --> (AnalysisJob Collection)
       |
       +--> [ML Service (Port 8000)]
                 |
                 |--> Ingest Historical CSV (yfinance)
                 |--> Run Preprocessing Pipeline (30 Features)
                 |--> Save Train / Val / Test / Inference Splits
                 |--> Train / Load XGBoost (CUDA)
                 |--> Train / Load PyTorch LSTM (Seq=60)
                 |--> Optimize Ensemble Weights on Validation Set
                 |--> Compute Return-Based Close Prediction
                 |
       +<--------+ Returns Predictions & Metrics
       |
(4.0 Trading Engine)
       |
       | 4. Execute Virtual Buy/Sell
       v
(5.0 Portfolio Controller) --> Update [Portfolio & Holdings Collections]
                           --> Insert [Transaction History]
       |
       | 5. Chat Query ("Explain RSI and AAPL forecast")
       v
(6.0 Assistant Gateway) ----> [AI Assistant (Port 8001)]
                                  |
                                  |--> Inject Financial System Prompt
                                  |--> Label Context as Unverified
                                  |--> Forward to Ollama API (Port 11434)
                                  |--> Qwen2.5-3B Generates Response
                                  |
       +<-------------------------+
       |
[User Receives Formatted Markdown Response]
```

---

## 4. Inter-Service Communication Contracts

### 4.1 Frontend to Backend (`http://localhost:5000/api`)
* **Transport**: HTTP/1.1 with JSON payloads.
* **Credentials**: Cookie-based authentication (`jwt` token stored in HTTP-only, SameSite cookie).
* **CORS Policy**: Whitelists `http://localhost:5173` and `http://127.0.0.1:5173` with `credentials: true`.

### 4.2 Backend to ML Microservice (`http://127.0.0.1:8000`)
* **Transport**: Internal Node.js `http` client.
* **Endpoints Used**:
  * `POST /api/historical/download`: Initiates background dataset download.
  * `POST /api/preprocess/run`: Triggers 30-feature pipeline.
  * `POST /api/xgboost/train` & `POST /api/xgboost/predict`: XGBoost operations.
  * `POST /api/lstm/train` & `POST /api/lstm/predict`: PyTorch LSTM operations.
  * `POST /api/ensemble/predict`: Hybrid weighted inference.
  * `GET /api/ensemble/compare/:symbol/:interval`: Comparative evaluation report.

### 4.3 Backend to AI Assistant Microservice (`http://127.0.0.1:8001`)
* **Transport**: Internal Node.js `http` client with 60-second generation timeout.
* **Endpoints Used**:
  * `GET /api/assistant/health`: Probes service and model readiness.
  * `POST /api/assistant/chat`: Relays user message and optional context.

### 4.4 AI Assistant to Ollama (`http://127.0.0.1:11434`)
* **Transport**: Persistent Python `requests.Session`.
* **Endpoint**: `POST /api/chat`.
* **Payload Structure**:
  ```json
  {
    "model": "qwen2.5:3b",
    "messages": [
      { "role": "system", "content": "..." },
      { "role": "user", "content": "..." }
    ],
    "stream": false,
    "options": {
      "temperature": 0.3,
      "top_p": 0.9,
      "num_predict": 1024
    }
  }
  ```

---

## 5. Security Architecture

1. **Authentication Boundary**:
   * Passwords hashed using bcrypt (10 rounds of salt generation).
   * JWT tokens signed using SHA-256 HMAC (`JWT_SECRET`) with a 24-hour expiration window.
   * Authentication token stored exclusively in an HTTP-only cookie, completely preventing Cross-Site Scripting (XSS) token extraction.
2. **API Protection & Sanitization**:
   * Helmet HTTP headers enabled to prevent clickjacking and MIME-type sniffing.
   * Input sanitization on all stock symbols using regex `/^[A-Za-z0-9.\-_]{1,15}$/` to eliminate path traversal and command injection vulnerabilities.
   * Finnhub and external provider API keys kept strictly server-side inside `backend/.env`.
3. **Local AI Model Isolation**:
   * Ollama runs locally on `127.0.0.1:11434` without public port exposure.
   * Prompt injection mitigations enforce strict boundaries refusing to provide certified financial advisory or guarantee monetary returns.

