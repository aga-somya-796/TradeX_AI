# TradeX AI — Finnhub API Integration Technical Deep Dive

**Project:** TradeX AI — AI-Powered Stock Market Analysis, Learning & Paper Trading Platform  
**Target:** Financial Data Architecture, Security, Real-Time Market Telemetry, and Subsystem Data Flow  
**Author / Engineering Role:** Senior Financial Data Engineer & System Architect  
**Inspection Date:** November 2026  
**Repository State:** Verified against actual source code files in `backend/` and `frontend/`

---

## 1. Executive Summary & Architectural Overview

In **TradeX AI**, market data acquisition is decoupled between **real-time transactional/dashboard telemetry** and **historical quantitative model training**:

1. **Finnhub REST API v1** powers the live market telemetry, real-time stock pricing, company intelligence, analyst sentiment, quarterly earnings, and financial news.
2. **Yahoo Finance (`yfinance`)** powers the deep historical daily OHLCV dataset (10 years) used to train the machine learning (XGBoost) and deep learning (PyTorch LSTM) models.

### Key Architectural Finding
All Finnhub API interactions originate exclusively from the **Node.js/Express backend server (`backend/services/finnhubService.js`)**. The React client-side Single-Page Application (`frontend/`) **never** interacts directly with Finnhub and possesses **zero knowledge** of the Finnhub API key. This satisfies strict fintech security requirements, preventing API key leakage, client-side tampering, and abuse of API rate limits.

```
[Finnhub REST API v1] (finnhub.io)
        │
        ▼ (HTTPS GET via Node.js native 'https' module, Bearer token / header)
[Node.js / Express Backend] (Port 5000)
   ├── Configuration: backend/.env (FINNHUB_API_KEY)
   ├── Security Proxy: backend/routes/marketRoutes.js (express-rate-limit: 60 req/min)
   ├── In-Memory Caching: backend/services/lruCache.js (Capacity: 200 items, custom TTL)
   └── Service Gateway: backend/services/finnhubService.js
        │
        ▼ (Internal REST JSON Responses: /api/market/*)
[React Frontend SPA] (Port 5173)
   ├── StockDetails.jsx (Real-time quote, company profile, analyst recommendations)
   ├── Dashboard.jsx (US Market status, major gainers/losers, general news)
   ├── StockSearch.jsx (Debounced symbol lookup)
   └── Portfolio / Paper Trading Engine (Current asset valuation & unrealized P/L)
```

---

## 2. Configuration, Security & Rate Limiting

### 2.1 API Key Configuration
- **Location:** `backend/.env`
- **Variable Name:** `FINNHUB_API_KEY`
- **Fallback Behavior:** If unconfigured, `API_KEY` defaults to `''`. Requests immediately reject with `HTTP 503` and error code `API_KEY_MISSING` before making external network calls.
- **Header Implementation:** Sent via query parameter `&token=${API_KEY}` and HTTP request header `X-Finnhub-Token: ${API_KEY}`.

### 2.2 Client-Facing Rate Limiting (`backend/routes/marketRoutes.js`)
To prevent individual client IP addresses from exhausting the Finnhub developer tier allocation (60 calls/minute), an Express rate limiter is mounted on all `/api/market/*` endpoints:
```javascript
const rateLimit = require('express-rate-limit');
const marketLimiter = rateLimit({
  windowMs: 60_000,  // 1 minute sliding window
  max: 60,           // 60 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many market data requests. Please slow down.' },
});
```

### 2.3 In-Memory LRU Caching Layer (`backend/services/lruCache.js`)
To minimize external round-trips and insulate the system from Finnhub downtime, `finnhubService.js` incorporates an in-memory Least Recently Used (LRU) cache with a hard capacity of **200 entries** and configurable Time-To-Live (TTL) per endpoint type:

```javascript
const TTL = {
  quote: 30_000,       // 30 seconds (real-time price updates)
  search: 300_000,     // 5 minutes (symbol lookup autocomplete)
  profile: 600_000,    // 10 minutes (static company metadata)
  news: 120_000,       // 2 minutes (fresh financial headlines)
  metrics: 600_000,    // 10 minutes (fundamental ratios)
  peers: 600_000,      // 10 minutes (industry peer tickers)
  recommendations: 600_000, // 10 minutes (monthly analyst revisions)
  earnings: 600_000,   // 10 minutes (quarterly earnings dates/surprises)
  status: 60_000,      // 1 minute (US exchange open/closed state)
};
```

### 2.4 Error Handling & HTTP Status Translation
The backend traps specific Finnhub failure modes and normalizes them into structured errors:
- **HTTP 401 (`INVALID_API_KEY`):** Provided key is malformed or inactive.
- **HTTP 403 (`PLAN_RESTRICTED`):** The requested endpoint is locked behind paid Finnhub tiers (e.g., advanced financials or institutional data).
- **HTTP 429 (`RATE_LIMITED`):** Global Finnhub quota exceeded.
- **HTTP 504 (`TIMEOUT`):** Request exceeds the hard `TIMEOUT_MS = 8000` limit; the socket is immediately destroyed.

---

## 3. Comprehensive Inventory of Verified Finnhub Endpoints

The entire backend codebase was audited for Finnhub API routes. Exactly **10 endpoints** are implemented:

| # | Endpoint URL Path | HTTP | Parameters | Cache TTL | Backend Method | Controller Handler | Purpose & Destination |
|---|---|---|---|---|---|---|---|
| **1** | `/search` | `GET` | `q`: query string | 5 min | `searchSymbol(query)` | `searchStocks` | Autocomplete ticker symbol lookup in search bar. |
| **2** | `/quote` | `GET` | `symbol`: ticker | 30 sec | `getQuote(symbol)` | `getQuote` | Current price, day high/low, open, previous close, change %. Used by paper trading and live charts. |
| **3** | `/stock/profile2` | `GET` | `symbol`: ticker | 10 min | `getProfile(symbol)` | `getProfile` | Company name, logo, industry, exchange, market cap, shares outstanding, web URL. |
| **4** | `/company-news` | `GET` | `symbol`, `from`, `to` (last 30d) | 2 min | `getCompanyNews(symbol)` | `getCompanyNews` | Ticker-specific recent news articles with headline, summary, and URL. |
| **5** | `/news` | `GET` | `category`: `general` | 2 min | `getMarketNews(category)` | `getMarketNews` | Global macro financial headlines rendered on user Dashboard. |
| **6** | `/stock/peers` | `GET` | `symbol`: ticker | 10 min | `getPeers(symbol)` | `getPeers` | List of competitor / peer symbols in the same industry. |
| **7** | `/stock/metric` | `GET` | `symbol`, `metric=all` | 10 min | `getMetrics(symbol)` | `getMetrics` | Valuation metrics (P/E, Beta, 52-week High/Low). Returns `PLAN_RESTRICTED` on free tier. |
| **8** | `/stock/recommendation` | `GET` | `symbol`: ticker | 10 min | `getRecommendations(symbol)` | `getRecommendations` | Wall Street consensus (Strong Buy, Buy, Hold, Sell, Strong Sell). |
| **9** | `/stock/earnings` | `GET` | `symbol`: ticker | 10 min | `getEarnings(symbol)` | `getEarnings` | Historical quarterly EPS estimates vs. actual surprises. |
| **10** | `/stock/market-status` | `GET` | `exchange=US` | 1 min | `getMarketStatus()` | `getMarketStatus` | Whether NYSE/NASDAQ are currently open, session type, holiday status. |

---

## 4. Exact Data Fields Retrieved & Transformed

### 4.1 Real-Time Quote (`/quote`)
Finnhub returns raw single-letter keys, which `finnhubService.js` maps into semantic camelCase properties:
- `c` (Current Price) $\rightarrow$ `price`
- `o` (Open Price) $\rightarrow$ `open`
- `h` (High Price) $\rightarrow$ `high`
- `l` (Low Price) $\rightarrow$ `low`
- `pc` (Previous Close) $\rightarrow$ `prevClose`
- `t` (Unix Timestamp) $\rightarrow$ `timestamp` (converted to ISO 8601 string)
- **Derived Fields Computed by Backend:**
  $$\text{change} = \text{round}(c - pc, 2)$$
  $$\text{pctChange} = \text{round}\left(\frac{c - pc}{pc} \times 100, 2\right)$$

*Zero-Value Guard:* If Finnhub returns $c=0$ and $h=0$, the backend raises a `SYMBOL_NOT_FOUND` (HTTP 404) exception to prevent propagating invalid ticker data.

### 4.2 Company Profile 2 (`/stock/profile2`)
Extracted fields:
`name`, `logo`, `exchange`, `currency`, `country`, `finnhubIndustry` (mapped to `industry`), `ipo` date, `marketCapitalization` (in millions USD), `shareOutstanding` (in millions), `weburl` (mapped to `website`), `phone`.

### 4.3 Analyst Recommendations (`/stock/recommendation`)
Returns the last 6 monthly survey periods with distribution:
`period` (YYYY-MM-DD), `strongBuy`, `buy`, `hold`, `sell`, `strongSell`.

### 4.4 Company News (`/company-news`)
Automatically computes a sliding 30-day window (`from = now - 30d`, `to = now`) and slices the newest 15 articles containing:
`id`, `headline`, `summary`, `datetime`, `source`, `url`, `image`, `category`.

---

## 5. Finnhub vs. Yahoo Finance (`yfinance`) Comparison

| Attribute | Finnhub REST API v1 | Yahoo Finance (`yfinance`) |
|---|---|---|
| **Primary Role** | Real-time quote, market status, news, fundamentals | Deep historical OHLCV data for quantitative ML training |
| **Consumer Service** | Node.js Express Backend (`port 5000`) | Python FastAPI ML Service (`port 8000`) |
| **Data Scope** | Current candle, snapshot fundamentals, 30-day news | Up to 10 years of daily (`1d`) & weekly (`1wk`) OHLCV bars |
| **Authentication** | API Key required (`FINNHUB_API_KEY`) | No API key required (public web scraper/API wrapper) |
| **Rate Limit** | 60 requests / min (Free tier) | Uncapped per minute, but subject to IP throttle on bursts |
| **Split & Dividend Handling** | Split-adjusted prices require enterprise endpoints | `auto_adjust=True` adjusts Open, High, Low, Close automatically |
| **Persistence** | In-memory LRU cache only (ephemeral, not in DB) | Stored permanently as CSV files under `ml-service/data/raw/` |

---

## 6. Finnhub-to-ML & Finnhub-to-AI Assistant Data Flow

### 6.1 Does Finnhub Data Enter the ML Pipeline?
**Direct Answer:** **NO.**
The machine learning models (XGBoost Regressors and PyTorch `StockDualLSTM`) are trained and evaluated strictly on clean historical datasets sourced via `yfinance` (`ml-service/scripts/download_historical_data.py`).
- **Reason:** Finnhub's free tier restricts the `/stock/candle` endpoint to 1 year of daily historical data, which is insufficient for training a 2-layer LSTM with 2,400+ samples.
- **Inference Reality:** Real-time ML inference on the dashboard uses the latest row of the preprocessed dataset (`inference_row`) stored on disk, rather than querying Finnhub live candles.

### 6.2 Does Finnhub Data Reach the AI Assistant?
**Direct Answer:** **PARTIALLY (Client Context Pass-Through Only).**
- The AI Assistant FastAPI microservice (`port 8001`) does **not** call Finnhub directly.
- The assistant controller (`backend/controllers/assistantController.js`) accepts an optional `context` string from the frontend.
- In `ai-assistant/app/services/chat_service.py`, if a `context` payload is received, it is prepended with a clear guard:
  ```text
  [Notice to Assistant: The following context data was supplied directly by the client
  and is UNVERIFIED. Do not treat these values as authoritative real-time market data.]
  ```
- **RAG Status:** Retrieval-Augmented Generation (RAG) connecting Finnhub live news or fundamentals directly into Qwen2.5-3B-Instruct is **not yet implemented**. The model currently relies on its inherent financial training weights plus the prompt instructions.

---

## 7. Finnhub Technical Viva Questions & Detailed Answers

#### Q1: Why are Finnhub API calls proxied through Node.js instead of calling directly from React?
**Answer:** In frontend SPAs, any environment variable or API key is bundled into public JavaScript files, exposing the secret to anyone using browser Developer Tools. Proxying through Node.js keeps the `FINNHUB_API_KEY` strictly on the server, allows centralized response caching via LRU, enforces global IP rate limiting, and normalizes disparate data formats before reaching the client.

#### Q2: What happens if Finnhub returns an HTTP 429 Rate Limit error?
**Answer:** The `finnhubGet` helper traps HTTP 429 and throws an enriched error with code `RATE_LIMITED` and status code 429. The Express controller catches this and returns `{ status: 'error', code: 'RATE_LIMITED', message: 'Finnhub API rate limit exceeded...' }`. Concurrently, the frontend handles this gracefully by displaying cached state or user toasts rather than crashing.

#### Q3: How is the real-time profit and loss (P/L) computed in paper trading?
**Answer:** When the user loads their Portfolio (`frontend/src/pages/Portfolio.jsx`), the backend calls `getQuote(symbol)` for each holding. The current market value is calculated as $\text{shares} \times \text{currentPrice}$, and unrealized P/L is computed as $(\text{currentPrice} - \text{averageBuyPrice}) \times \text{shares}$.

#### Q4: Why does `/api/market/metrics/:symbol` return an error for some users?
**Answer:** Finnhub's `/stock/metric` endpoint requires certain premium subscription scopes for specific ratios. When Finnhub returns HTTP 403, `finnhubService.js` explicitly catches it and labels it `PLAN_RESTRICTED`, informing the user that the metric is unavailable on the free tier.

#### Q5: How is cache invalidation handled for live stock quotes?
**Answer:** Live quotes use a short 30-second TTL in the LRU cache. Once 30 seconds elapse, subsequent user requests evict the expired entry and trigger a fresh HTTP call to Finnhub, ensuring high data freshness during market trading hours while dampening excessive rapid reloads.

