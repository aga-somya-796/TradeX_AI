"""
TradeX AI Documentation - Part 4: Conversational AI, Database, UI, APIs, and Security
Chapter 12: Conversational AI Assistant – Qwen2.5-3B-Instruct
Chapter 13: Database Design and Paper Trading Engine
Chapter 14: Frontend Design and User Experience
Chapter 15: API Design and Service Communication Specification
Chapter 16: Security, Configuration, and Integrity
"""

from .helpers import (
    add_h1,
    add_h2,
    add_h3,
    add_p,
    add_bullet,
    add_table_data,
    add_equation_box,
    add_code_block,
)


def build_part4_assistant_paper_ui(doc):
    # =========================================================================
    # CHAPTER 12: CONVERSATIONAL AI ASSISTANT – QWEN2.5-3B-INSTRUCT
    # =========================================================================
    add_h1(doc, "CHAPTER 12: CONVERSATIONAL AI ASSISTANT – QWEN2.5-3B-INSTRUCT", page_break_before=True)

    add_h2(doc, "12.1 Foundations of Generative Pretrained Transformers")
    add_p(
        doc,
        "Generative Large Language Models (LLMs) are autoregressive deep neural networks trained on massive corpora of natural language text. Built upon "
        "the self-attention Transformer architecture introduced by Vaswani et al. (2017), modern LLMs predict the probability distribution of the next token "
        "given a sequence of preceding context tokens: $P(w_t \\mid w_1, w_2, \\dots, w_{t-1})$. Through instruction fine-tuning and Reinforcement Learning "
        "from Human Feedback (RLHF), these models develop the semantic capability to follow complex operational guidelines, answer technical inquiries, and "
        "synthesize structured knowledge."
    )

    add_h2(doc, "12.2 Qwen2.5-3B-Instruct Model Architecture and 4-Bit Quantization")
    add_p(
        doc,
        "TradeX AI deploys **Qwen2.5-3B-Instruct**, a state-of-the-art 3-billion-parameter language model developed by Alibaba Cloud. The model features "
        "SwiGLU feedforward activation functions, Rotary Position Embeddings (RoPE), and Grouped-Query Attention (GQA) across 36 transformer layers with a "
        "native context window of up to 32,768 tokens. In standard 16-bit floating-point precision (FP16), the model weights occupy ~6.5 GB of storage and memory, "
        "which would exceed the dedicated 6.0 GB VRAM limit of consumer laptop GPUs."
    )
    add_p(
        doc,
        "To achieve local hardware acceleration without out-of-memory (OOM) crashes, the model is compiled into **4-bit quantized GGUF format (Q4_K_M)**. "
        "Post-training quantization clusters 16-bit weight matrices into 4-bit integer bins while preserving critical outlier weight scales. In Q4_K_M format, "
        "the model requires only **~2.2 GB of VRAM**, fitting comfortably into the NVIDIA RTX 3050 Laptop GPU with over 3.7 GB of headroom remaining for "
        "context caching, system OS graphics compositing, and PyTorch tensors."
    )

    add_h2(doc, "12.3 Ollama Local Execution on RTX 3050 6GB GPU")
    add_p(
        doc,
        "The model is served using **Ollama** (`http://127.0.0.1:11434`), a lightweight, high-performance C++ LLM inference engine built on `llama.cpp`. "
        "Ollama automatically detects the installed NVIDIA driver (551.76) and offloads all 36 transformer layers directly onto the GPU's CUDA cores. "
        "Local execution provides three monumental advantages: (1) **Zero Cloud Cost**: Eliminates recurring per-token fees associated with OpenAI or Anthropic APIs; "
        "(2) **Total Data Privacy**: User chat messages and paper-trading portfolio details never leave the user's personal machine; and "
        "(3) **Ultra-Low Latency**: Generates tokens at over 45 tokens per second, completing brief queries in 1.15 seconds."
    )

    add_h2(doc, "12.4 Anti-Hallucination System Prompt and Financial Boundary Enforcement")
    add_p(
        doc,
        "A major risk of LLMs in finance is hallucinating fictitious stock prices or promising guaranteed investment returns. TradeX AI enforces a strict, "
        "hardened system prompt (`ai-assistant/app/prompts/system_prompt.py`) on every chat interaction:"
    )
    prompt_box = (
        "CORE SYSTEM DIRECTIVE:\n"
        "1. Beginner-Friendly Explanations: Deconstruct complex jargon (RSI, MACD, P/E) using simple analogies.\n"
        "2. Distinguish Facts from Predictions: Clearly frame ML forecasts as probabilistic statistical estimates, never certainties.\n"
        "3. Uncertainty & Risk: Emphasize that all markets involve risk; NEVER guarantee returns or profits.\n"
        "4. Anti-Hallucination Policy: NEVER invent stock prices, targets, or earnings dates. If unverified, explicitly state:\n"
        "   'I do not have access to verified real-time data for this symbol in this query.'\n"
        "5. Paper-Trading Context: Remind users that all TradeX orders and balances are virtual learning simulations.\n"
        "6. Regulatory Boundary: You are an educational tutor, NOT a certified SEBI/SEC investment advisor."
    )
    add_code_block(doc, prompt_box)

    add_h2(doc, "12.5 Resilient Standby Fallback Architecture and Error Isolation")
    add_p(
        doc,
        "If the user has not launched the Ollama daemon (`ollama serve`) or has not yet downloaded `qwen2.5:3b`, the AI Assistant service must never crash or "
        "emit a generic 500 Internal Server Error. The runtime inspector (`ai-assistant/app/model/model_loader.py`) probes `/api/tags` and detects states: "
        "`ready`, `model_missing`, `ollama_unavailable`, or `error`. If offline, the service gracefully returns HTTP 200 with `status: 'service_unavailable'` "
        "and actionable terminal setup instructions (`ollama pull qwen2.5:3b`), ensuring zero fake answers."
    )

    # =========================================================================
    # CHAPTER 13: DATABASE DESIGN AND PAPER TRADING ENGINE
    # =========================================================================
    add_h1(doc, "CHAPTER 13: DATABASE DESIGN AND PAPER TRADING ENGINE")

    add_h2(doc, "13.1 MongoDB Data Schemas: Users, Portfolios, Holdings, Transactions")
    add_p(
        doc,
        "The persistence tier is designed around six strongly-typed Mongoose schemas in `backend/models/`: "
        "(1) **`User`**: Manages unique user identity, email index, bcrypt password hash, and registration timestamps; "
        "(2) **`Portfolio`**: Stores current cash balance (initialized at $100,000.00 virtual cash), total capital invested, and realized profit/loss; "
        "(3) **`Holding`**: Sub-document tracking ticker symbol, current share quantity, and dynamic weighted average purchase cost basis; "
        "(4) **`Transaction`**: Immutable audit record storing transaction ID, user reference, symbol, type (`BUY` or `SELL`), executed share count, "
        "executed price, total dollar volume, and ISO timestamp; "
        "(5) **`Watchlist`**: User-curated array of monitored ticker strings; and "
        "(6) **`AnalysisJob`**: Tracks asynchronous background data download and ML training tasks with progress percentage and status flags."
    )

    add_h2(doc, "13.2 Mathematical Modeling of Virtual Capital and Weighted Average Cost Basis")
    add_p(
        doc,
        "When an investor purchases shares of the same company at differing market prices over time, calculating the true purchase cost requires a "
        "**Weighted Average Cost (WAC)** formula. Naively averaging the purchase prices ignores share volume and produces severe accounting errors. "
        "TradeX AI's paper trading engine calculates the updated cost basis on every BUY order:"
    )
    add_equation_box(doc, "\\text{WAC}_{\\text{new}} = \\frac{(Q_{\\text{old}} \\times \\text{WAC}_{\\text{old}}) + (Q_{\\text{new}} \\times P_{\\text{buy}})}{Q_{\\text{old}} + Q_{\\text{new}}}", "13.1")
    add_p(
        doc,
        "Numerical Demonstration: Suppose a user initiates an investment in Apple Inc. (AAPL): "
        "(1) On Day 1, the user buys 10 shares at $150.00. Total cost = $1,500.00; WAC = $150.00. "
        "(2) On Day 5, AAPL price increases to $200.00. The user buys an additional 10 shares. Total cost of new batch = $2,000.00. "
        "Applying Equation 13.1:"
    )
    add_equation_box(doc, "\\text{WAC}_{\\text{new}} = \\frac{(10 \\times 150) + (10 \\times 200)}{10 + 10} = \\frac{1500 + 2000}{20} = \\frac{3500}{20} = \\$175.00", "13.2")
    add_p(
        doc,
        "The portfolio now holds exactly 20 shares of AAPL with an authoritative cost basis of $175.00 per share."
    )

    add_h2(doc, "13.3 Realized and Unrealized Profit/Loss Computation Engines")
    add_p(
        doc,
        "A cornerstone of financial literacy is distinguishing between paper gains (**Unrealized P/L**) and locked-in profits (**Realized P/L**):"
    )
    add_equation_box(doc, "\\text{Unrealized P/L} = (P_{\\text{current}} - \\text{WAC}) \\times Q_{\\text{held}}", "13.3")
    add_equation_box(doc, "\\text{Realized P/L} = (P_{\\text{sell}} - \\text{WAC}) \\times Q_{\\text{sold}}", "13.4")
    add_p(
        doc,
        "Numerical Demonstration: Continuing from the previous holding (20 shares at WAC $175.00): "
        "(1) If the market price reaches $220.00, the user's **Unrealized P/L** is: $(220 - 175) \\times 20 = +\\$900.00$. "
        "(2) The user decides to take partial profits and executes a SELL order for 5 shares at $220.00. "
        "Applying Equation 13.4:"
    )
    add_equation_box(doc, "\\text{Realized P/L} = (220.00 - 175.00) \\times 5 = 45.00 \\times 5 = +\\$225.00", "13.5")
    add_p(
        doc,
        "The user's liquid cash balance increases by $5 \\times 220.00 = \\$1,100.00$. The portfolio permanently records +$225.00 in cumulative realized profits, "
        "while the remaining 15 shares stay in holdings with an unaltered cost basis of $175.00. This rigorous implementation teaches learners authentic portfolio accounting."
    )

    add_h2(doc, "13.4 Atomic Order Execution, Duplicate Prevention, and Idempotency")
    add_p(
        doc,
        "In simulated trading, race conditions can allow users to exploit double-spending (e.g. clicking 'Buy' rapidly before balance deductions complete). "
        "TradeX AI enforces strict backend validation: (1) Cash and share balances are checked synchronously within MongoDB query conditions; "
        "(2) Balance deductions and holding increments execute atomically; (3) Order quantities must be positive integers; (4) Overselling is rejected "
        "(HTTP 400 'Insufficient share balance'); and (5) Client-side submission buttons are disabled with loading spinners during transit to prevent duplicate submissions."
    )

    # =========================================================================
    # CHAPTER 14: FRONTEND DESIGN AND USER EXPERIENCE
    # =========================================================================
    add_h1(doc, "CHAPTER 14: FRONTEND DESIGN AND USER EXPERIENCE")

    add_h2(doc, "14.1 Financial UI Design Philosophy and Visual Hierarchy")
    add_p(
        doc,
        "Financial applications present high densities of quantitative information. Poor user interface design overwhelms beginners with visual clutter, "
        "flashing red/green text, and confusing nested menus. TradeX AI enforces a clean, modern financial light-theme design philosophy built upon "
        "three principles: (1) **Predictable Visual Hierarchy**: Important portfolio balances and directional signals occupy prominent upper card positions; "
        "(2) **Restrained Semantic Palette**: Emerald green (`#10B981`) indicates positive price changes and profits; Rose red (`#F43F5E`) indicates price drops "
        "and losses; Slate gray (`#64748B`) handles neutral baselines; and (3) **Accessible Typography**: High-contrast, clean sans-serif typography paired with "
        "monospaced numerals for currency and percentage alignment."
    )

    add_h2(doc, "14.2 Systematic Breakdown of 12 Major React View Pages")
    add_p(doc, "The frontend client comprises twelve fully integrated view components:")
    add_bullet(doc, " Overview presenting total virtual net worth, cash balance, asset distribution pie chart, top market gainers/losers, and recent transaction log.", "1. Dashboard (`Dashboard.jsx`):")
    add_bullet(doc, " Debounced search input querying Finnhub symbols, displaying company names, exchange tags, and quick-add watchlist buttons.", "2. Stock Search (`StockSearch.jsx`):")
    add_bullet(doc, " In-depth company view presenting real-time price, day high/low, volume, 52-week statistics, interactive candlestick charts, and instant Buy/Sell modal.", "3. Stock Details (`StockDetails.jsx`):")
    add_bullet(doc, " User-curated grid of monitored ticker cards with real-time price changes and one-click removal.", "4. Watchlist (`Watchlist.jsx`):")
    add_bullet(doc, " Comprehensive holdings table showing ticker, shares held, weighted average buy price, current market price, total invested, current valuation, and unrealized P/L.", "5. Portfolio (`Portfolio.jsx`):")
    add_bullet(doc, " Interactive order execution modal with real-time total cost calculation, cash sufficiency checks, and instant validation.", "6. Trading Interface (`TradingModal.jsx`):")
    add_bullet(doc, " Paginated, chronological audit log of all executed Buy/Sell orders with transaction IDs, execution prices, quantities, and timestamps.", "7. Transaction History (`Transactions.jsx`):")
    add_bullet(doc, " Advanced quantitative workspace displaying 30 engineered features, model training controls, and comparative evaluation cards for XGBoost, LSTM, and Hybrid Ensemble.", "8. AI Analyzer (`AIAnalyzer.jsx`):")
    add_bullet(doc, " Real-time conversational tutoring chat interface with suggested prompt pills, model status indicator, markdown message rendering, and execution duration badges.", "9. AI Assistant (`AIAssistant.jsx`):")
    add_bullet(doc, " Secure login form with email/password validation, error banners, and automatic redirect to dashboard upon successful session cookie creation.", "10. User Login (`Login.jsx`):")
    add_bullet(doc, " Registration form with client-side password strength checking and automatic portfolio initialization.", "11. User Registration (`Register.jsx`):")
    add_bullet(doc, " User profile view displaying account creation dates, virtual wallet reset options, and session logout actions.", "12. Settings (`Settings.jsx`):")

    add_h2(doc, "14.3 State Management, Asynchronous Polling, and Toast Notifications")
    add_p(
        doc,
        "Component state is managed locally via React hooks (`useState`, `useEffect`, `useCallback`, `useRef`). Long-running background operations "
        "(such as downloading 10 years of historical data or training an LSTM sequence model) utilize asynchronous polling: the frontend triggers the task, "
        "receives an `AnalysisJob` UUID, and polls `GET /api/analysis/status/:jobId` every 2 seconds, displaying an animated progress bar until completion. "
        "User actions trigger non-blocking toast alerts providing immediate feedback on order executions or network errors."
    )

    # =========================================================================
    # CHAPTER 15: API DESIGN AND SERVICE COMMUNICATION SPECIFICATION
    # =========================================================================
    add_h1(doc, "CHAPTER 15: API DESIGN AND SERVICE COMMUNICATION SPECIFICATION")

    add_h2(doc, "15.1 Complete Inter-Service REST API Catalog")
    add_p(
        doc,
        "Table 15.1 summarizes the complete REST API interface catalog operating across the Node.js Backend (Port 5000), ML Microservice (Port 8000), "
        "and AI Assistant Microservice (Port 8001)."
    )

    api_catalog = [
        ("POST", "/api/auth/register", "5000", "Public", "Register new user with hashed credentials"),
        ("POST", "/api/auth/login", "5000", "Public", "Authenticate credentials and issue JWT cookie"),
        ("POST", "/api/auth/logout", "5000", "Private", "Clear active session cookie"),
        ("GET", "/api/users/profile", "5000", "Private", "Retrieve authenticated user identity"),
        ("GET", "/api/market/quote/:symbol", "5000", "Public", "Fetch live normalized quote from Finnhub"),
        ("GET", "/api/market/profile/:symbol", "5000", "Public", "Fetch company fundamental profile"),
        ("GET", "/api/market/search?q=", "5000", "Public", "Search tickers via Finnhub symbol lookup"),
        ("GET", "/api/portfolio", "5000", "Private", "Get cash balance, holdings, and P/L metrics"),
        ("POST", "/api/trading/order", "5000", "Private", "Execute virtual Buy/Sell market order"),
        ("GET", "/api/trading/transactions", "5000", "Private", "Retrieve chronological transaction audit log"),
        ("GET", "/api/watchlist", "5000", "Private", "Retrieve user's persistent stock watchlist"),
        ("POST", "/api/watchlist/add", "5000", "Private", "Add ticker symbol to user watchlist"),
        ("DELETE", "/api/watchlist/remove/:sym", "5000", "Private", "Remove ticker symbol from watchlist"),
        ("POST", "/api/historical/download", "8000", "Internal", "Download 10-year OHLCV data via yfinance"),
        ("POST", "/api/preprocess/run", "8000", "Internal", "Clean data and derive 30 technical features"),
        ("POST", "/api/xgboost/train", "8000", "Internal", "Train dual-head XGBoost on CUDA GPU"),
        ("POST", "/api/xgboost/predict", "8000", "Internal", "Generate return-based XGBoost close forecast"),
        ("POST", "/api/lstm/train", "8000", "Internal", "Train 60-sequence PyTorch LSTM network"),
        ("POST", "/api/lstm/predict", "8000", "Internal", "Generate return-based LSTM sequence forecast"),
        ("POST", "/api/ensemble/predict", "8000", "Internal", "Generate validation-weighted hybrid forecast"),
        ("GET", "/api/ensemble/compare/:sym/:int", "8000", "Internal", "Retrieve benchmark comparison report vs baseline"),
        ("GET", "/api/assistant/health", "8001 / 5000", "Public", "Probe Ollama reachability and GPU status"),
        ("POST", "/api/assistant/chat", "8001 / 5000", "Public", "Execute conversational query via Qwen2.5-3B")
    ]
    add_table_data(doc, ["Method", "Endpoint Path", "Port", "Access", "Functional Purpose"], api_catalog, [0.8, 2.3, 0.6, 0.8, 2.0], "Table 15.1: Complete Inter-Service REST API Endpoint Catalog")

    # =========================================================================
    # CHAPTER 16: SECURITY, CONFIGURATION, AND INTEGRITY
    # =========================================================================
    add_h1(doc, "CHAPTER 16: SECURITY, CONFIGURATION, AND INTEGRITY")

    add_h2(doc, "16.1 Password Hashing, Salting, and Cryptographic Practices")
    add_p(
        doc,
        "User passwords stored in plaintext represent an unacceptable vulnerability. TradeX AI uses `bcryptjs` to hash all passwords prior to MongoDB "
        "persistence. Bcrypt incorporates a cryptographically strong salt generated across 10 rounds ($2^{10} = 1,024$ key expansion iterations), making "
        "pre-computed rainbow table attacks and dictionary brute-force attempts computationally intractable."
    )

    add_h2(doc, "16.2 JWT Tokens in Secure HTTP-Only SameSite Cookies")
    add_p(
        doc,
        "Authentication tokens stored in client `localStorage` or `sessionStorage` are directly vulnerable to theft via Cross-Site Scripting (XSS). "
        "TradeX AI strictly transmits JWT authentication tokens inside an HTTP-only cookie (`Set-Cookie: jwt=...; HttpOnly; SameSite=Lax`). "
        "Because browsers prohibit client-side JavaScript from accessing HTTP-only cookies, malicious injected scripts cannot exfiltrate user credentials."
    )

    add_h2(doc, "16.3 Dynamic Multi-Origin CORS Whitelisting")
    add_p(
        doc,
        "During local development on Windows, Vite binds to `0.0.0.0` (`host: true`), allowing developers and testers to access the application via either "
        "`http://localhost:5173` or `http://127.0.0.1:5173`. If an Express server enforces a static single origin string, requests originating from the "
        "alternative loopback IP are blocked by browser CORS preflight checks. As resolved in Part 9, `backend/server.js` implements dynamic multi-origin "
        "whitelisting that checks the incoming `Origin` header and permits credentials from both `localhost` and `127.0.0.1` origins cleanly."
    )

    add_h2(doc, "16.4 Environment Variables, Secrets Segregation, and API Key Cloaking")
    add_p(
        doc,
        "All sensitive credentials (such as `MONGODB_URI`, `JWT_SECRET`, and `FINNHUB_API_KEY`) are quarantined in environment files (`.env`) that are "
        "strictly excluded from Git tracking via `.gitignore`. Sample configuration templates (`.env.example`) are provided with non-functional placeholders "
        "to ensure safe version control."
    )
