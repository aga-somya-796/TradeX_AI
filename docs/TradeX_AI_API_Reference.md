# TradeX AI – Complete REST API Specification

**Platform**: TradeX AI Multi-Tier System  
**Document Version**: 2.0 (Post-Part 9 Verification)

---

## 1. Authentication & User Management Endpoints (Express Backend - Port 5000)

### 1.1 Register User
* **Method**: `POST`
* **Route**: `/api/auth/register`
* **Access**: Public
* **Request Body**:
  ```json
  {
    "name": "Somya Agarwal",
    "email": "somya@example.com",
    "password": "Password123!"
  }
  ```
* **Success Response (201 Created)**:
  ```json
  {
    "status": "success",
    "data": {
      "user": {
        "id": "66d3a82f1b4e5c0012a9bc11",
        "name": "Somya Agarwal",
        "email": "somya@example.com",
        "createdAt": "2026-11-01T10:00:00.000Z"
      }
    }
  }
  ```
* **Header Set**: `Set-Cookie: jwt=<token>; Path=/; HttpOnly; SameSite=Lax`

### 1.2 Login User
* **Method**: `POST`
* **Route**: `/api/auth/login`
* **Access**: Public
* **Request Body**:
  ```json
  {
    "email": "somya@example.com",
    "password": "Password123!"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "message": "Logged in successfully",
    "data": {
      "user": {
        "id": "66d3a82f1b4e5c0012a9bc11",
        "name": "Somya Agarwal",
        "email": "somya@example.com"
      }
    }
  }
  ```

### 1.3 Logout User
* **Method**: `POST`
* **Route**: `/api/auth/logout`
* **Access**: Private (Authenticated)
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "message": "Logged out successfully"
  }
  ```
* **Header Set**: Clears `jwt` cookie.

### 1.4 Get Current User Profile
* **Method**: `GET`
* **Route**: `/api/users/profile`
* **Access**: Private (Authenticated)
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "data": {
      "id": "66d3a82f1b4e5c0012a9bc11",
      "name": "Somya Agarwal",
      "email": "somya@example.com",
      "createdAt": "2026-11-01T10:00:00.000Z"
    }
  }
  ```

---

## 2. Market Data Proxy Endpoints (Express Backend - Port 5000)

### 2.1 Get Real-Time Quote
* **Method**: `GET`
* **Route**: `/api/market/quote/:symbol`
* **Access**: Public
* **Example**: `/api/market/quote/AAPL`
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "data": {
      "symbol": "AAPL",
      "currentPrice": 237.50,
      "change": 2.15,
      "percentChange": 0.91,
      "highPrice": 238.10,
      "lowPrice": 235.40,
      "openPrice": 235.80,
      "previousClose": 235.35,
      "timestamp": 1730476800
    }
  }
  ```

### 2.2 Get Company Profile
* **Method**: `GET`
* **Route**: `/api/market/profile/:symbol`
* **Access**: Public
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "data": {
      "symbol": "AAPL",
      "companyName": "Apple Inc",
      "exchange": "NASDAQ",
      "industry": "Technology",
      "marketCapitalization": 3620000,
      "shareOutstanding": 15300
    }
  }
  ```

### 2.3 Search Stocks
* **Method**: `GET`
* **Route**: `/api/market/search?q=:query`
* **Access**: Public
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "symbol": "AAPL",
        "description": "APPLE INC",
        "type": "Common Stock"
      }
    ]
  }
  ```

---

## 3. Paper Trading & Portfolio Endpoints (Express Backend - Port 5000)

### 3.1 Get User Portfolio
* **Method**: `GET`
* **Route**: `/api/portfolio`
* **Access**: Private (Authenticated)
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "data": {
      "cashBalance": 94062.50,
      "totalInvested": 5937.50,
      "currentPortfolioValue": 100250.00,
      "unrealizedPL": 250.00,
      "unrealizedPLPercentage": 4.21,
      "holdings": [
        {
          "symbol": "AAPL",
          "shares": 25,
          "averageBuyPrice": 237.50,
          "currentPrice": 240.00,
          "totalCost": 5937.50,
          "currentValue": 6000.00,
          "unrealizedPL": 62.50,
          "unrealizedPLPercentage": 1.05
        }
      ]
    }
  }
  ```

### 3.2 Execute Virtual Order (Buy / Sell)
* **Method**: `POST`
* **Route**: `/api/trading/order`
* **Access**: Private (Authenticated)
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "type": "BUY",
    "quantity": 10,
    "price": 237.50
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "message": "BUY order for 10 shares of AAPL executed successfully",
    "data": {
      "transactionId": "tx_66d3b10c92",
      "symbol": "AAPL",
      "type": "BUY",
      "quantity": 10,
      "executedPrice": 237.50,
      "totalAmount": 2375.00,
      "newCashBalance": 91687.50,
      "timestamp": "2026-11-01T15:30:00.000Z"
    }
  }
  ```

### 3.3 Get Transaction History
* **Method**: `GET`
* **Route**: `/api/trading/transactions`
* **Access**: Private (Authenticated)
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "data": {
      "transactions": [
        {
          "id": "tx_66d3b10c92",
          "symbol": "AAPL",
          "type": "BUY",
          "quantity": 10,
          "price": 237.50,
          "totalAmount": 2375.00,
          "createdAt": "2026-11-01T15:30:00.000Z"
        }
      ]
    }
  }
  ```

---

## 4. Machine Learning & Analysis Endpoints (ML Microservice - Port 8000)

### 4.1 Historical Data Download
* **Method**: `POST`
* **Route**: `/api/historical/download`
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d",
    "period_years": 10
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "message": "Historical data downloaded and verified successfully",
    "symbol": "AAPL",
    "interval": "1d",
    "rows": 2516,
    "file_path": "data/raw/yfinance/AAPL_1d.csv"
  }
  ```

### 4.2 Run Feature Engineering & Preprocessing
* **Method**: `POST`
* **Route**: `/api/preprocess/run`
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "symbol": "AAPL",
    "total_rows": 2464,
    "train_rows": 1724,
    "val_rows": 369,
    "test_rows": 371,
    "feature_count": 30,
    "pipeline_version": "6.0"
  }
  ```

### 4.3 Train XGBoost Models
* **Method**: `POST`
* **Route**: `/api/xgboost/train`
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "symbol": "AAPL",
    "duration_seconds": 0.82,
    "device": "cuda",
    "metrics": {
      "return_model": {
        "rmse": 0.015285,
        "mae": 0.010859,
        "directional_accuracy_pct": 53.1
      }
    }
  }
  ```

### 4.4 XGBoost Prediction
* **Method**: `POST`
* **Route**: `/api/xgboost/predict`
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "symbol": "AAPL",
    "interval": "1d",
    "reference_date": "2026-10-30",
    "target_date": "2026-11-02",
    "reference_close_price": 237.50,
    "predicted_return_pct": 0.85,
    "return_based_close_prediction": 239.52,
    "direct_close_prediction": 238.10,
    "predicted_direction": "BULLISH",
    "confidence_score": 68.4
  }
  ```

### 4.5 Train PyTorch LSTM Model
* **Method**: `POST`
* **Route**: `/api/lstm/train`
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d",
    "epochs": 35,
    "batch_size": 32,
    "lr": 0.001
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "symbol": "AAPL",
    "interval": "1d",
    "epochs_trained": 35,
    "final_train_loss": 0.000412,
    "final_val_loss": 0.000389
  }
  ```

### 4.6 PyTorch LSTM Prediction
* **Method**: `POST`
* **Route**: `/api/lstm/predict`
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "symbol": "AAPL",
    "interval": "1d",
    "reference_close_price": 237.50,
    "predicted_return_pct": 0.42,
    "return_based_close_prediction": 238.50,
    "predicted_direction": "BULLISH"
  }
  ```

### 4.7 Hybrid Ensemble Prediction
* **Method**: `POST`
* **Route**: `/api/ensemble/predict`
* **Request Body**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "symbol": "AAPL",
    "interval": "1d",
    "weights": { "xgboost": 0.95, "lstm": 0.05 },
    "reference_close_price": 237.50,
    "hybrid_return_pct": 0.83,
    "hybrid_predicted_close": 239.47,
    "xgboost_prediction": { "return_pct": 0.85, "close": 239.52 },
    "lstm_prediction": { "return_pct": 0.42, "close": 238.50 },
    "predicted_direction": "BULLISH"
  }
  ```

### 4.8 Side-by-Side Model Comparison
* **Method**: `GET`
* **Route**: `/api/ensemble/compare/:symbol/:interval`
* **Example**: `/api/ensemble/compare/AAPL/1d`
* **Success Response (200 OK)**:
  ```json
  {
    "symbol": "AAPL",
    "interval": "1d",
    "sample_count": 371,
    "comparison": {
      "xgboost": { "return_rmse": 0.015285, "directional_accuracy_pct": 53.1 },
      "lstm": { "return_rmse": 0.040301, "directional_accuracy_pct": 46.63 },
      "hybrid_ensemble": { "return_rmse": 0.015435, "directional_accuracy_pct": 47.44 },
      "naive_baseline": { "return_rmse": 0.015363, "directional_accuracy_pct": 0.0 }
    },
    "best_performer": "xgboost"
  }
  ```

---

## 5. Conversational AI Assistant Endpoints (FastAPI - Port 8001 & Express Gateway)

### 5.1 AI Assistant Health Status
* **Method**: `GET`
* **Route**: `/api/assistant/health`
* **Access**: Public
* **Success Response (200 OK)**:
  ```json
  {
    "status": "healthy",
    "service_name": "TradeX AI Investment Assistant",
    "port": 8001,
    "model_name": "qwen2.5:3b",
    "model_status": "ready",
    "inference_provider": "Ollama (Local HTTP API)",
    "ollama_reachable": true,
    "installed_models": ["qwen2.5:3b", "qwen:latest"],
    "gpu_info": {
      "detected": true,
      "gpu_name": "NVIDIA GeForce RTX 3050 6GB Laptop GPU",
      "vram_mb": 6144,
      "offload_capable": true
    },
    "last_checked": "2026-11-01T17:00:00.000Z"
  }
  ```

### 5.2 AI Assistant Conversational Chat
* **Method**: `POST`
* **Route**: `/api/assistant/chat`
* **Access**: Public / Authenticated
* **Request Body**:
  ```json
  {
    "message": "Explain what RSI is and how it helps in analyzing stocks.",
    "symbol": "AAPL",
    "conversation_id": "conv_923841"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "status": "success",
    "response": "RSI (Relative Strength Index) is a momentum oscillator that measures the speed and change of price movements on a scale from 0 to 100...\n\n- Above 70: Overbought\n- Below 30: Oversold\n- Around 50: Neutral",
    "model_name": "qwen2.5:3b",
    "model_status": "ready",
    "conversation_id": "conv_923841",
    "symbol": "AAPL",
    "generation_duration_sec": 7.75,
    "context_sources_used": [],
    "disclaimer": "Disclaimer: TradeX AI provides educational market analytics and simulated paper trading. Predictions and analysis are not financial advice and do not guarantee profits or future performance."
  }
  ```
* **Offline Fallback Response (200 OK with Standby Notice)**:
  ```json
  {
    "status": "service_unavailable",
    "response": "⚠️ TradeX AI Assistant is currently in standby mode.\n\n**Engine Status**: `ollama_unavailable`\n**Target Model**: `qwen2.5:3b`\n\n**Setup Required**:\n1. Make sure Ollama is installed and running (`ollama serve`).\n2. Run: ollama pull qwen2.5:3b",
    "model_name": "qwen2.5:3b",
    "model_status": "ollama_unavailable",
    "setup_guidance": "ollama serve",
    "disclaimer": "Disclaimer: TradeX AI provides educational market analytics..."
  }
  ```

