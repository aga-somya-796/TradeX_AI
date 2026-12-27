# TradeX AI — AI-Powered Stock Market Learning, Analysis & Paper Trading Platform

> **BTech Second-Year Capstone Project**  
> An educational, practical, and beginner-friendly financial platform combining traditional Machine Learning (**XGBoost**), Deep Learning (**PyTorch LSTM**), Generative AI (**Qwen2.5-3B-Instruct**), and zero-risk **Paper Trading**.

---

## 📸 Application Screenshots

Explore the main TradeX AI interfaces in the order shown below. Place the corresponding PNG files in `docs/screenshots/` using these exact filenames so GitHub can render them automatically.

<table>
  <tr>
    <td width="50%">
      <p align="center"><b>01 · Dashboard</b></p>
      <img src="docs/screenshots/01-dashboard.png" alt="TradeX AI dashboard" width="100%">
    </td>
    <td width="50%">
      <p align="center"><b>02 · Stock Analysis</b></p>
      <img src="docs/screenshots/02-stock-analysis.png" alt="TradeX AI stock analysis" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%">
      <p align="center"><b>03 · AI Assistant</b></p>
      <img src="docs/screenshots/03-ai-assistant.png" alt="TradeX AI assistant" width="100%">
    </td>
    <td width="50%">
      <p align="center"><b>04 · Paper Trading</b></p>
      <img src="docs/screenshots/04-paper-trading.png" alt="TradeX AI paper trading" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%">
      <p align="center"><b>05 · Watchlist</b></p>
      <img src="docs/screenshots/05-watchlist.png" alt="TradeX AI watchlist" width="100%">
    </td>
    <td width="50%">
      <p align="center"><b>06 · Stocks Explorer</b></p>
      <img src="docs/screenshots/06-Stocks.png" alt="TradeX AI stocks explorer" width="100%">
    </td>
  </tr>
</table>

---

## 1. Project Overview & Multi-Source Architecture

**TradeX AI** is designed to demystify financial markets for students and novice investors. By integrating quantitative predictive models alongside an interactive AI investment assistant, the platform bridges the gap between theoretical market concepts and real-time execution—allowing users to practice trading strategies with virtual currency before risking real capital.

### Dual Market-Data Provider Strategy (Part 4)

TradeX AI combines **two complementary market data sources**:

1. **Source A: Finnhub API (Real-Time & Company Data)**
   - Stock search & discovery
   - Company profile & industry metrics
   - Real-time stock quotes (Price, Open, High, Low, Previous Close, Change, % Change)
   - Company news (last 30 days) & general market news
   - Company peer recommendations
   - US Market Open/Closed status (`America/New_York` timezone)
   - *Security Rule:* Finnhub API Key is kept **exclusively in the Node.js backend** environment variables and never exposed to the frontend.

2. **Source B: Yahoo Finance via `yfinance` (Historical Datasets)**
   - 10-year weekly OHLCV historical datasets
   - Automated on-demand historical downloading
   - Auto-adjusted prices (`auto_adjust=True`)
   - Strict data validation & normalization
   - Local CSV dataset persistence (`ml-service/data/raw/yfinance/`)
   - Structured JSON metadata tracking
   - Foundation for future **XGBoost (Part 7)** and **PyTorch LSTM (Part 8)** model training.

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        React 18 + Vite Frontend                        │
│                (Tailwind CSS, Chart.js, React Router)                  │
└───────────────────▲────────────────────────────▲───────────────────────┘
                    │ REST / Cookies             │ REST
                    ▼                            ▼
┌──────────────────────────────────────┐ ┌───────────────────────────────┐
│        Main Node.js Backend          │ │       Python ML Service       │
│       Express REST API (:5000)       │ │        FastAPI (:8000)        │
├──────────────────────────────────────┤ ├───────────────────────────────┤
│ • Finnhub Market Data Proxy          │ │ • Yahoo Finance (yfinance)    │
│ • API Key Concealment & LRU Cache    │ │ • 10-Year OHLCV Downloader    │
│ • Analysis Request Orchestrator      │ │ • MultiIndex Column Handler   │
│ • Duplicate Download Prevention      │ │ • CSV & Metadata Storage      │
│ • JWT Cookie Authentication          │ │ • Scikit-learn Preprocessing  │
│ • Watchlist & Portfolio Management   │ │ • Future: XGBoost Classifier  │
│ • Virtual Paper Trading Engine       │ │ • Future: PyTorch LSTM        │
│ • MongoDB & Mongoose Persistence     │ └───────────────▲───────────────┘
└───────────────────▲──────────────────┘                 │
                    │ REST (localhost sync)               │
                    └─────────────────────────────────────┘
```

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React.js 18, Vite, Tailwind CSS, React Router v6, Chart.js, react-chartjs-2, Lucide React, Axios |
| **Main Backend** | Node.js, Express.js, REST API, Mongoose ODM, Helmet, CORS, Cookie-Parser, Express-Rate-Limit, Express-Validator, UUID |
| **Database** | MongoDB 8.x / MongoDB Atlas |
| **Authentication** | JSON Web Tokens (JWT) stored in Secure HTTP-Only Cookies, bcryptjs password hashing |
| **Market Data (Real-time)** | Finnhub REST API (via Node.js backend proxy) |
| **Market Data (Historical)** | Yahoo Finance via Python `yfinance` library (via FastAPI background tasks) |
| **ML Backend** | Python 3.11, FastAPI, Uvicorn, Pandas, NumPy, Scikit-learn, Joblib |
| **Machine Learning** | XGBoost (Part 7) |
| **Deep Learning** | **PyTorch**, PyTorch LSTM, Dataset & DataLoader *(Strictly No TensorFlow/Keras)* (Part 8) |
| **Generative AI** | Qwen2.5-3B-Instruct, Hugging Face Transformers, PEFT / LoRA (Part 9) |

---

## 3. Finnhub API Setup & Configuration

### 1. Register for Finnhub
1. Sign up for a free account at [https://finnhub.io](https://finnhub.io).
2. Go to your [Finnhub Dashboard](https://finnhub.io/dashboard) to copy your API key.

### 2. Configure Backend Environment
Edit `backend/.env` (or copy from `backend/.env.example`):
```env
# Finnhub API Key (Kept strictly on Node.js backend)
FINNHUB_API_KEY=your_finnhub_api_key_here

# Python FastAPI ML Service
ML_SERVICE_HOST=localhost
ML_SERVICE_PORT=8000
```

### 3. Finnhub Free-Plan Limitations & Truthful Reporting
- **Rate Limit:** Free accounts are rate-limited to **60 requests/minute**. The backend enforces an LRU memory cache with per-endpoint TTL (30s for quotes, 5min for searches, 10min for profiles/metrics) to prevent rate-limit penalties.
- **Restricted Endpoints:** Certain financial metrics or premium fields return HTTP 403 on the free tier. The backend intercepts HTTP 403 and returns a clear, truthful response:
  > `"Data is not available with the current Finnhub API plan."`
- **Zero Fake Data:** If an endpoint is unavailable or throttled, TradeX AI reports the truthful error rather than inventing simulated numbers.

---

## 4. Automatic Historical Data Download Workflow

### Core User Workflow
1. User searches for a US stock (e.g., **Apple - AAPL** or **NVIDIA - NVDA**).
2. User opens the stock details page.
3. User clicks **"Analyze Stock"**.
4. A confirmation modal appears displaying:
   - Stock Name & Symbol (`AAPL`)
   - Historical Period: `10 years`
   - Data Source: `Yahoo Finance (yfinance)`
   - Candle Interval: `Weekly (1wk)`
5. User clicks **"Confirm & Analyze"**.
6. The frontend sends `POST /api/analysis/request` to the Node.js backend.
7. The backend checks if a valid 10-year dataset already exists:
   - **If dataset exists & valid:** Reuses it immediately (`status: ready`).
   - **If download in progress:** Connects frontend to the active `jobId` to prevent duplicate concurrent downloads.
   - **If missing/invalid:** Creates a new tracked MongoDB job record, triggers a background job in FastAPI (`POST /api/historical/download`), and returns a unique `jobId`.
8. The frontend polls `GET /api/analysis/status/:jobId` every 2 seconds with truthful status messages:
   - *"Checking existing historical data..."*
   - *"Downloading AAPL historical data from Yahoo Finance..."*
   - *"Validating OHLCV records..."*
   - *"Saving CSV..."*
   - *"Historical data ready!"*
9. Once ready, the Chart.js **Historical Price Chart** reloads immediately to display the weekly OHLCV series.

---

## 5. Duplicate Download Prevention System

TradeX AI incorporates a **two-tier deduplication mechanism**:

1. **Database & API Layer (`backend/controllers/analysisController.js`):**
   - MongoDB `AnalysisJob` model stores `jobId`, `symbol`, `interval`, `years`, `status`, and `metadata`.
   - A compound index `{ symbol: 1, interval: 1, status: 1 }` guarantees that if any job is currently in `queued`, `downloading`, or `validating` status, any incoming request for the same symbol & interval will **reuse the existing active job ID**.
   - Completed jobs with valid metadata are served immediately from cache.

2. **FastAPI ML Layer (`ml-service/app/services/job_manager.py`):**
   - Checks on-disk CSV files (`ml-service/data/raw/yfinance/{symbol}_{interval}.csv`) and matching metadata before scheduling a download.
   - If an in-memory job is running, reuses it.
   - Uses FastAPI `BackgroundTasks` so HTTP requests never hang during network downloads.

---

## 6. Historical CSV Validation & Storage

### Storage Locations
- **Raw CSV Data:** `ml-service/data/raw/yfinance/{symbol}_{interval}.csv` (e.g., `AAPL_1wk.csv`)
- **Metadata:** `ml-service/data/raw/yfinance/{symbol}_{interval}_metadata.json` and mirrored in `ml-service/data/metadata/`

### CSV Normalization & Quality Checks
- **MultiIndex Handling:** Flattens yfinance 1.7+ MultiIndex columns `('Close', 'AAPL')` to standard column names.
- **Columns:** Standardized to `Date`, `Open`, `High`, `Low`, `Close`, `Volume`.
- **Date Formatting:** Normalized to `YYYY-MM-DD`, duplicate dates dropped, sorted ascending.
- **Price Integrity:** Zero or negative prices dropped; invalid High < Low bounds rectified.
- **Adjusted Prices:** Documented that `auto_adjust=True` produces split and dividend adjusted prices.

### Example Metadata Output (`AAPL_1wk_metadata.json`)
```json
{
  "symbol": "AAPL",
  "source": "Yahoo Finance",
  "requested_years": 10,
  "requested_period": "10y",
  "interval": "1wk",
  "auto_adjust": true,
  "price_adjustment_notes": "OHLC prices are adjusted prices (auto_adjust=True)",
  "actual_first_date": "2016-10-31",
  "actual_last_date": "2026-10-26",
  "actual_coverage_years": 9.98,
  "number_of_records": 522,
  "columns": ["Date", "Open", "High", "Low", "Close", "Volume"],
  "validation_status": "VALID",
  "status": "ready",
  "warnings": [],
  "download_timestamp": "2026-11-01T08:17:15.051576+00:00",
  "csv_file": "AAPL_1wk.csv"
}
```

---

## 7. API Endpoints Reference

### Finnhub Market Data (Node.js Backend `:5000`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/market/status` | US Market open/closed status (`America/New_York`) |
| `GET` | `/api/market/search?q=AAPL` | Search US stocks by ticker or company name |
| `GET` | `/api/market/quote/:symbol` | Live real-time quote (Price, Open, High, Low, PrevClose, Change) |
| `GET` | `/api/market/profile/:symbol` | Company profile (Name, Logo, Industry, MarketCap, Website) |
| `GET` | `/api/market/news/:symbol` | Company-specific news for the last 30 days |
| `GET` | `/api/market/news` | General US market news |
| `GET` | `/api/market/peers/:symbol` | Industry peer tickers |
| `GET` | `/api/market/metrics/:symbol` | Basic financial metrics (P/E, 52W High/Low) |
| `GET` | `/api/market/recommendations/:symbol`| Analyst buy/hold/sell consensus |
| `GET` | `/api/market/earnings/:symbol` | Historical quarterly earnings surprises |

### Historical Analysis & Downloads (Node.js Backend `:5000`)
| Method | Endpoint | Description | Protected |
|---|---|---|---|
| `POST` | `/api/analysis/request` | Request 10-year historical download (deduplicated) | Yes |
| `GET` | `/api/analysis/status/:jobId` | Poll download job progress & metadata | Yes |
| `POST` | `/api/analysis/internal/sync` | Localhost internal sync from FastAPI ML service | Internal |

### Historical Data Service (Python FastAPI `:8000`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/historical/download` | Trigger asynchronous background download via yfinance |
| `GET` | `/api/historical/download/status/{jobId}` | Query in-memory / disk job status |
| `GET` | `/api/historical/symbols` | List all downloaded datasets and coverage summaries |
| `GET` | `/api/historical/{symbol}?interval=1wk` | Query OHLCV records from validated CSV |
| `GET` | `/api/historical/{symbol}/metadata` | Fetch dataset metadata |

---

## 8. Step-by-Step Run Instructions (Windows PowerShell)

### 1. Start MongoDB Community Server
Ensure local MongoDB is running on port 27017:
```powershell
# Using installed MongoDB binary
& "C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe" --dbpath "backend\data\db" --port 27017
```

### 2. Start Python FastAPI ML Service
Open PowerShell in the project root:
```powershell
# Activate dedicated virtual environment
.\ml-service\.venv\Scripts\Activate.ps1

# Run FastAPI server on port 8000
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --app-dir ml-service
```
FastAPI Health Check: `http://localhost:8000/health`  
FastAPI Swagger Docs: `http://localhost:8000/docs`

### 3. Start Node.js Backend Server
Open a second PowerShell window:
```powershell
cd backend
npm run dev
```
Backend Health Check: `http://localhost:5000/api/health`

### 4. Start React Frontend
Open a third PowerShell window:
```powershell
cd frontend
npm run dev
```
Frontend Web Application: `http://localhost:5173`

---

## 9. Manual Downloader for Debugging

For development, testing, or offline preparation, you can execute the downloader script directly via CLI without starting the web UI:

```powershell
.\ml-service\.venv\Scripts\python.exe ml-service/scripts/download_historical_data.py --symbol AAPL --years 10 --interval 1wk
```

Supported flags:
- `--symbol`: Stock ticker (e.g. `AAPL`, `NVDA`, `MSFT`, `GOOGL`, `AMZN`, `TSLA`, `META`)
- `--years`: Historical period in years (default: `10`)
- `--interval`: Candle interval (`1wk`, `1d`, `1mo`) (default: `1wk`)

---

## 10. Part 5: Paper Trading System Enhancement

The virtual paper trading system provides:
- **$100,000 USD** virtual cash baseline for all accounts.
- **Idempotency Protection:** Double execution and race condition prevention using per-user unique idempotency keys in MongoDB.
- **Weighted Average Cost Basis:** Exact portfolio accounting on Buy orders (`(existing_invested + new_cost) / total_qty`).
- **Realized P/L Tracking:** Accurate FIFO cost-basis calculation on partial or full Sell orders (`proceeds - (sold_qty * avg_price)`).
- **Portfolio Analytics:** Dynamic computation of liquid cash, invested basis, unrealized P/L, total realized P/L, total account equity, and asset allocation percentages.
- **Transaction Audit Log:** Filterable by transaction type (`BUY`/`SELL`) and symbol, with pagination and realized P/L display.

---

## 11. Part 6: ML Data Preprocessing & Feature Engineering

Automated feature engineering pipeline for time-series stock modeling:
- **Data Cleaning:** Chronological ordering, duplicate removal, strict OHLC bounds verification, and positive value checks.
- **Technical Indicators (30 Features):**
  - Moving Averages: SMA (5, 10, 20, 50), EMA (12, 26)
  - Momentum: RSI (14-period Wilder smoothed)
  - Trend: MACD Line (12, 26), Signal Line (9), Histogram
  - Volatility: 10-period rolling volatility, High-Low range, Open-Close change
  - Returns: 1-period, 5-period, and 10-period percentage returns
  - Volume: 1-period Volume change %
  - Lag Features: `Close_Lag_1, 2, 3, 5`, `Volume_Lag_1`, `Return_Lag_1, 2, 3`
- **Supervised Targets:** `Next_Period_Close` and `Next_Period_Return` (with latest observation preserved as inference row).
- **Leakage Prevention:** Chronological train/val/test splitting (70% / 15% / 15%) with `MinMaxScaler` fitted strictly on the training set.
- **Execution:**
  ```powershell
  # CLI Execution
  .\ml-service\.venv\Scripts\python.exe -m preprocessing.pipeline --symbol AAPL

  # FastAPI Endpoints
  # POST /api/ml/preprocessing/run       {"symbol": "AAPL"}
  # GET  /api/ml/preprocessing/status/{symbol}
  # GET  /api/ml/preprocessing/report/{symbol}
  ```

---

## 12. Part 7: GPU-Accelerated XGBoost Model Training & Prediction

GPU-accelerated XGBoost dual regression models for price and return forecasting:
- **Automatic Device Selection:** Detects NVIDIA CUDA GPU via `device_manager.py`. Uses `tree_method="hist", device="cuda"` on NVIDIA GeForce RTX 3050 Laptop GPU. Automatically falls back to CPU if CUDA is unavailable or encounters memory errors.
- **Dual Regression Architecture:**
  - **Model 1 (Close):** Predicts `Next_Period_Close` in USD ($).
  - **Model 2 (Return):** Predicts `Next_Period_Return` (percentage return) and Direction (`BULLISH` / `BEARISH` / `NEUTRAL`).
- **Feature Importance:** Computes ranked normalized information gain across all 30 engineered features.
- **Out-of-Sample Evaluation:** Evaluates on unseen chronological test split (MAE, RMSE, R², and Directional Accuracy % for returns).
- **Native JSON Persistence:** Saved atomically in `ml-service/models/xgboost/{SYMBOL}/` (`close_model.json`, `return_model.json`, `metadata.json`, `evaluation_report.json`).
- **Execution:**
  ```powershell
  # CLI Training Execution
  cd ml-service
  .\.venv\Scripts\python.exe -m xgboost_module.pipeline --symbol AAPL

  # FastAPI Endpoints
  # GET  /api/ml/xgboost/device
  # POST /api/ml/xgboost/train                   {"symbol": "AAPL"}
  # GET  /api/ml/xgboost/status/{symbol}
  # POST /api/ml/xgboost/predict                 {"symbol": "AAPL"}
  # GET  /api/ml/xgboost/report/{symbol}
  # GET  /api/ml/xgboost/feature-importance/{symbol}
  # GET  /api/ml/xgboost/models
  ```

---

## 13. Troubleshooting Common Issues

1. **`Finnhub API key is not configured` (HTTP 503)**
   - Check that `backend/.env` contains `FINNHUB_API_KEY=<your_key>`.
   - Restart the Node.js backend after updating `.env`.
2. **`Data is not available with the current Finnhub API plan` (HTTP 403)**
   - Certain metrics are restricted on Finnhub's free tier. This is normal and handled gracefully by the UI without breaking functionality.
3. **`FastAPI connection refused` (Port 8000)**
   - Verify the FastAPI service is running: `Invoke-RestMethod http://localhost:8000/health`.
4. **`Historical data not yet downloaded` on Stock Details page**
   - Click the **"Analyze Stock"** button on the details page to trigger the automated 10-year download via Yahoo Finance.

---

## 11. Complete 10-Part Project Roadmap

- [x] **PART 1: Project Setup, Planning & Foundation** *(Completed)*
- [x] **PART 2: Complete Frontend Development** *(Completed)*
- [x] **PART 3: Backend & Database Integration** *(Completed)*
- [x] **PART 4: Complete Market Data Integration (Finnhub API + Yahoo Finance yfinance)** *(Completed)*
- [x] **PART 5: Paper Trading System Enhancement** *(Completed)*
- [x] **PART 6: ML Data Preprocessing & Feature Engineering** *(Completed)*
- [x] **PART 7: GPU-Accelerated XGBoost Model Development** *(Completed)*
- [ ] **PART 8: PyTorch LSTM Model Development** (Deep learning time-series price sequence forecasting)
- [ ] **PART 9: Qwen AI Investment Assistant** (Qwen2.5-3B-Instruct integration & PEFT/LoRA fine-tuning)
- [ ] **PART 10: Integration, End-to-End Testing & Deployment** (Docker, production readiness, capstone presentation)
