# TradeX AI – B.Tech Viva Voce Preparation Guide

**Project Title**: TradeX AI – AI-Powered Stock Market Analysis, Learning, and Paper Trading Platform  
**Degree**: Bachelor of Technology in Computer Science & Engineering (Artificial Intelligence & Machine Learning)  
**Institution**: Shri Ram Murti Smarak College of Engineering & Technology, Bareilly  

This comprehensive question-and-answer guide is designed to prepare students for academic defense and technical viva examinations covering software architecture, financial engineering, machine learning pipelines, deep learning sequence models, and local LLM deployment.

---

## Category 1: Project Overview & Objectives

### Q1. What is TradeX AI and what core problem does it solve?
**Answer**:  
TradeX AI is a full-stack educational financial platform that combines real-time market data visualization, machine learning-driven trend and return forecasting (XGBoost and PyTorch LSTM), a local conversational AI investment tutor (Qwen2.5-3B via Ollama), and a virtual paper-trading engine. It solves the problem of financial literacy and risk barriers for beginners who find traditional brokerage apps (such as Zerodha or Groww) intimidating, lacking in AI-guided explanations, and too financially risky for inexperienced trading practice.

### Q2. How is TradeX AI different from commercial platforms like Groww or Zerodha?
**Answer**:  
Commercial brokerage platforms focus strictly on real-money order routing, clearing, and regulatory compliance. They do not provide automated machine learning feature engineering, statistical return predictions, or contextual conversational AI tutoring. TradeX AI is purpose-built as an educational simulation platform where users trade with risk-free virtual capital ($100,000 demo wallet), examine technical indicator feature weights, compare model predictions against a naive baseline, and learn concepts interactively without monetary risk.

---

## Category 2: Software Architecture & System Design

### Q3. Explain the high-level architecture of TradeX AI.
**Answer**:  
TradeX AI follows a decoupled multi-tier microservices architecture:
1. **Frontend**: React 18, Vite, and Tailwind CSS running on port 5173.
2. **Main Application Backend**: Node.js and Express.js running on port 5000, connected to a MongoDB database. It handles user authentication, portfolio accounting, paper order execution, and acts as an API gateway.
3. **ML Microservice**: Python FastAPI service running on port 8000. It manages dataset downloading, 30-feature preprocessing, XGBoost training/inference, and PyTorch LSTM models.
4. **AI Assistant Microservice**: Python FastAPI service running on port 8001. It coordinates system prompts, health diagnostics, and routes chat requests to a locally hosted Ollama server (port 11434) running Qwen2.5-3B-Instruct.

### Q4. Why did you separate the Machine Learning service and AI Assistant into independent FastAPI services?
**Answer**:  
Separation of concerns and fault isolation:
- The ML microservice on port 8000 executes compute-heavy data processing, feature calculations, and PyTorch/XGBoost tensor operations that can consume significant CPU/GPU memory during training runs.
- The AI Assistant service on port 8001 handles conversational queries requiring persistent HTTP streaming sessions with Ollama.
- If one service crashes or undergoes long-running model retraining, the other service and the main trading platform continue operating without interruption.

---

## Category 3: Frontend Development (React & Vite)

### Q5. Why was Vite chosen over Create React App (CRA)?
**Answer**:  
Vite utilizes native ES Modules (ESM) during development, eliminating the costly bundling step required by Webpack-based tools like Create React App. Vite provides near-instantaneous Hot Module Replacement (HMR) regardless of application size and builds production bundles using Rollup with aggressive tree-shaking, resulting in faster compile times and smaller asset bundles.

### Q6. How does the frontend handle authentication state securely?
**Answer**:  
The frontend relies on HTTP-only, SameSite cookies containing signed JWT tokens. Because HTTP-only cookies cannot be read or modified by client-side JavaScript (`document.cookie`), the application is fundamentally protected against token theft via Cross-Site Scripting (XSS). Centralized Axios interceptors (`api.js`) include `withCredentials: true` on every request.

---

## Category 4: Backend & Database (Node.js, Express & MongoDB)

### Q7. Why did you choose MongoDB instead of a relational database like PostgreSQL?
**Answer**:  
MongoDB's document-oriented JSON/BSON model naturally aligns with financial market objects (such as nested stock quotes, dynamic technical indicator dictionaries, variable historical metadata, and transaction logs). Furthermore, schema flexibility allowed seamless iteration across development stages without requiring complex database schema migrations.

### Q8. What collections exist in the MongoDB database?
**Answer**:  
The database contains:
- `users`: User authentication, hashed passwords, timestamps.
- `portfolios`: Virtual cash balance, total invested amount, realized profit/loss.
- `holdings`: Stock ticker, share count, weighted average purchase cost basis.
- `transactions`: Immutable audit log of every virtual BUY/SELL order with timestamp and price.
- `watchlists`: User-curated list of monitored ticker symbols.
- `analysisjobs`: Asynchronous tracking for historical download and ML training tasks.
- `predictionhistories`: Audit log of quantitative ML forecasts evaluated against subsequent market closes.

---

## Category 5: Stock Market Fundamentals

### Q9. What is the difference between a Market Order and a Limit Order?
**Answer**:  
A **Market Order** instructs the broker to buy or sell immediately at the best available current market price. Execution is guaranteed, but the exact execution price may slip in volatile markets. A **Limit Order** sets a maximum price the buyer is willing to pay or a minimum price the seller is willing to accept. Execution only occurs if the market reaches the specified limit price. TradeX AI implements market order execution based on the latest verified Finnhub candle.

### Q10. What is the Bid-Ask spread and why does it matter?
**Answer**:  
The **Bid Price** is the highest price a buyer is willing to pay, while the **Ask Price** is the lowest price a seller is willing to accept. The difference between them is the **Bid-Ask Spread**. It represents the transaction cost of trading and serves as a primary measure of market liquidity. High-volume liquid stocks (like AAPL) have spreads of a few cents, whereas illiquid stocks exhibit wide spreads.

---

## Category 6: Data Collection & Preprocessing

### Q11. Why can random train-test splitting never be used for stock market data?
**Answer**:  
Stock market data is a non-stationary time series characterized by temporal dependencies. If a random split (e.g. `train_test_split(shuffle=True)`) is applied, future data points will leak into the training set while past data points appear in the test set. This constitutes severe **look-ahead bias** (data leakage), causing the model to learn from future price movements that would never be available during real-time forward trading. TradeX AI strictly uses **chronological splitting**: 70% oldest data for training, 15% intermediate for validation, and 15% most recent for testing.

### Q12. How do you handle missing dates caused by market holidays and weekends?
**Answer**:  
Stock exchanges are closed on weekends and federal holidays. Treating time series as evenly spaced calendar days introduces artificial zero-volume gaps. TradeX AI indexes data strictly by **trading trading days** (trading index), sorting by date and dropping non-trading calendar dates rather than interpolating synthetic prices.

---

## Category 7: Feature Engineering

### Q13. Name the technical indicators engineered in TradeX AI and their formulas.
**Answer**:  
TradeX AI calculates 30 features, including:
1. **Simple Moving Averages (SMA 5, 10, 20, 50)**:
   $$\text{SMA}_n = \frac{1}{n} \sum_{i=0}^{n-1} P_{t-i}$$
2. **Exponential Moving Averages (EMA 12, 26)**:
   $$\text{EMA}_t = \alpha P_t + (1 - \alpha) \text{EMA}_{t-1}, \quad \alpha = \frac{2}{n + 1}$$
3. **Relative Strength Index (RSI 14)**:
   $$\text{RSI} = 100 - \frac{100}{1 + \text{RS}}, \quad \text{RS} = \frac{\text{Average Gain}}{\text{Average Loss}}$$
4. **MACD Line & Histogram**:
   $$\text{MACD} = \text{EMA}_{12} - \text{EMA}_{26}, \quad \text{Signal} = \text{EMA}_9(\text{MACD}), \quad \text{Hist} = \text{MACD} - \text{Signal}$$
5. **Historical Volatility (10-period rolling standard deviation of returns)**.
6. **High-Low Range & Open-Close Change**.
7. **Lagged Features**: Close prices and returns at $t-1, t-2, t-3, t-5$.

---

## Category 8: XGBoost Machine Learning Model

### Q14. Why did you choose XGBoost for stock trend analysis?
**Answer**:  
Extreme Gradient Boosting (XGBoost) is exceptionally effective on tabular financial features because:
1. It builds an ensemble of shallow decision trees that capture non-linear feature interactions (e.g., RSI overbought combined with high volatility).
2. It incorporates explicit $L_1$ (`reg_alpha`) and $L_2$ (`reg_lambda`) regularization terms directly into the objective loss function to penalize model complexity and prevent overfitting.
3. It handles feature multicollinearity gracefully and executes rapidly on CUDA-enabled GPUs via histogram-based tree building (`tree_method="hist"`).

### Q15. Why does TradeX AI predict returns instead of directly predicting the raw close price?
**Answer**:  
Raw stock prices are non-stationary, meaning their statistical properties (mean and variance) change over time as companies grow or experience inflation. A model trained on raw prices fails when the stock trades outside its historical price domain. **Percentage returns** ($R_t = \frac{P_t - P_{t-1}}{P_{t-1}}$), however, are stationary, scale-invariant, and bounded. Once the return is predicted, the future price is reconstructed using the latest actual market close:
$$\hat{P}_{t+1} = P_{\text{actual}, t} \times (1 + \hat{R}_{t+1})$$

---

## Category 9: PyTorch LSTM Deep Learning Model

### Q16. What is the vanishing gradient problem in standard RNNs, and how does LSTM solve it?
**Answer**:  
In standard Recurrent Neural Networks (RNNs), backpropagating gradients over extended sequence lengths involves repeated matrix multiplications. If eigenvalues are less than 1, gradients decay exponentially toward zero (**vanishing gradient**), preventing the network from learning long-term dependencies.  
Long Short-Term Memory (LSTM) networks solve this by introducing an explicit **Cell State** ($C_t$) that acts as a linear conveyor belt governed by three multiplicative non-linear gating mechanisms:
- **Forget Gate** ($f_t$): Determines what information to discard from the previous cell state.
- **Input Gate** ($i_t$): Determines which new candidate values ($\tilde{C}_t$) to store in the cell state.
- **Output Gate** ($o_t$): Controls which portions of the updated cell state to emit as the hidden state ($h_t$).

### Q17. What sequence lookback length is used in TradeX AI's LSTM?
**Answer**:  
The model uses a sequence lookback window of **60 trading days** (approximately 3 calendar months). At inference time, the model takes the most recent 60-day feature tensor of shape `(1, 60, 30)` to forecast the next period return.

---

## Category 10: Hybrid Ensemble & Benchmarking

### Q18. How are ensemble weights calculated in TradeX AI?
**Answer**:  
Ensemble weights are optimized through grid search to minimize the Mean Squared Error (MSE) on the **chronological validation set only**:
$$\min_{w_{\text{xgb}}} \text{MSE}_{\text{val}}\left(w_{\text{xgb}} \hat{R}_{\text{xgb}} + (1 - w_{\text{xgb}}) \hat{R}_{\text{lstm}}\right)$$
To ensure neither model is completely suppressed, weights are bounded between $0.05$ and $0.95$. Crucially, the **test set is strictly withheld** during weight optimization to preserve honest generalization.

### Q19. Why did standalone XGBoost outperform the Hybrid Ensemble on AAPL daily test data?
**Answer**:  
On the AAPL daily test set (371 out-of-sample candles), standalone XGBoost achieved a Return RMSE of $0.015285$, while PyTorch LSTM achieved $0.040301$. Because the LSTM suffered higher variance on recent regime shifts, blending even 5% of its prediction increased the hybrid RMSE to $0.015435$. This is an essential empirical finding in machine learning: combining models does not automatically yield superior performance if one sub-model exhibits significantly higher error on the target distribution.

---

## Category 11: Conversational AI & Local LLM

### Q20. Why did you use Qwen2.5-3B-Instruct via Ollama instead of calling the OpenAI ChatGPT API?
**Answer**:  
1. **Zero Recurring Cost & Independence**: Commercial APIs incur per-token charges and require internet access.
2. **Data Privacy**: User chat prompts and paper-trading portfolio details are never transmitted to third-party cloud servers.
3. **Local Hardware Feasibility**: Qwen2.5-3B in 4-bit quantized GGUF format requires only ~2.2 GB of VRAM, running comfortably on a consumer NVIDIA RTX 3050 Laptop GPU (6GB VRAM) with low generation latency (~1.2s for short queries).

### Q21. How does the assistant prevent hallucinating stock prices?
**Answer**:  
The prompt engineering layer enforces a strict anti-hallucination directive:
- If current market prices or company fundamentals are not supplied in the verified context payload, the assistant must explicitly respond: *"I do not have access to verified real-time data for this symbol in this query."*
- It is prohibited from fabricating numerical price targets or predicting guaranteed returns.

---

## Category 12: Paper Trading Math & Mechanics

### Q22. How is the weighted average cost basis calculated when buying additional shares?
**Answer**:  
$$\text{New Average Cost} = \frac{(\text{Existing Quantity} \times \text{Existing Avg Price}) + (\text{New Quantity} \times \text{Purchase Price})}{\text{Existing Quantity} + \text{New Quantity}}$$
*Example*: If a user owns 10 shares of AAPL at \$150 and purchases 10 more shares at \$200, the new average purchase price is:
$$\frac{(10 \times 150) + (10 \times 200)}{20} = \frac{1500 + 2000}{20} = \$175.00$$

### Q23. How is Realized Profit/Loss calculated upon selling shares?
**Answer**:  
$$\text{Realized P/L} = (\text{Selling Price} - \text{Average Purchase Price}) \times \text{Quantity Sold}$$
*Example*: If the user sells 5 shares from the above holding at \$220, the realized profit is:
$$(220 - 175) \times 5 = \$225.00$$
The remaining 15 shares retain the identical average cost basis of \$175.00.

---

## Category 13: Security, Error Handling & Diagnostics

### Q24. How did you resolve the CORS origin issue between localhost and 127.0.0.1?
**Answer**:  
Vite binds to `0.0.0.0` (`host: true`), allowing connections from either `localhost:5173` or `127.0.0.1:5173`. When Express had a static single origin string (`http://localhost:5173`), browser requests originated from `127.0.0.1` were blocked by browser CORS preflight checks. We resolved this by implementing a dynamic origin validation callback in `backend/server.js` that verifies whether the incoming `Origin` header matches either `localhost` or `127.0.0.1` before granting `Access-Control-Allow-Origin` and `Access-Control-Allow-Credentials`.

---

## Category 14: System Limitations & Future Scope

### Q25. What are the key limitations of TradeX AI in its current release?
**Answer**:  
1. **Execution Reality**: Real-world trading involves order book slippage, partial fills, exchange fees, and bid-ask spreads, which are simplified in paper trading.
2. **Finnhub Rate Limits**: Free-tier market API limits to 30-60 calls per minute.
3. **Weekly Model Availability**: Models for certain symbols are currently trained exclusively on daily candles (`1d`), requiring further expansion for weekly intervals (`1wk`).

---

*(This document contains 40 complete questions across all project disciplines for academic defense preparation).*

