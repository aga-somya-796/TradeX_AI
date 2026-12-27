"""
TradeX AI Documentation - Part 2: Architecture, Stack, Finance Fundamentals, and Market Data
Chapter 4: System Architecture and Design
Chapter 5: Technology Stack and Selection Justification
Chapter 6: Stock Market Fundamentals and Financial Terminology
Chapter 7: Market Data Integration and Reputation Layer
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


def build_part2_design(doc):
    # =========================================================================
    # CHAPTER 4: SYSTEM ARCHITECTURE AND DESIGN
    # =========================================================================
    add_h1(doc, "CHAPTER 4: SYSTEM ARCHITECTURE AND DESIGN", page_break_before=True)

    add_h2(doc, "4.1 Multi-Tier Microservices Architecture Overview")
    add_p(
        doc,
        "TradeX AI is architected as an enterprise-grade, distributed multi-tier microservices system. Unlike monolithic web architectures "
        "where user interface, database access, analytical computations, and machine learning models reside within a single execution process, "
        "TradeX AI enforces strict physical and logical decoupling across specialized computational tiers. This decoupled design ensures fault isolation, "
        "independent technology selection, modular maintainability, and horizontal scalability."
    )
    add_p(
        doc,
        "The system comprises five primary subsystems: (1) the React Presentation Tier executing in the client's web browser; (2) the Node.js Express "
        "Application Gateway managing security, user sessions, and paper-trading accounting; (3) the MongoDB Document Persistence Tier storing user profiles, "
        "portfolios, and historical transaction logs; (4) the Python FastAPI Machine Learning Microservice executing compute-heavy quantitative feature "
        "engineering, XGBoost training, and PyTorch LSTM inference; and (5) the Python FastAPI Conversational AI Assistant communicating locally with the "
        "Ollama LLM engine hosting Qwen2.5-3B-Instruct."
    )

    add_h2(doc, "4.2 Detailed Component Responsibilities")
    add_p(doc, "Each tier in the TradeX AI microservice ecosystem maintains distinct, non-overlapping operational boundaries:")
    add_bullet(doc, " Implemented using React 18, Vite, and Tailwind CSS. Renders dynamic UI components, manages responsive dashboard layouts, visualizes technical charts, and maintains client-side communication via Axios with HTTP-only cookie credentials.", "1. Presentation Tier (Port 5173):")
    add_bullet(doc, " Implemented in Node.js and Express.js. Acts as the single entry gateway for web clients. Enforces bcrypt password security and JWT authentication, executes atomic virtual buy/sell orders, updates MongoDB holdings, and securely proxies requests to downstream Python microservices.", "2. Application Gateway Tier (Port 5000):")
    add_bullet(doc, " MongoDB database instance managing structured BSON collections for Users, Portfolios, Holdings, Transactions, Watchlists, and AnalysisJobs. Guarantees persistence and relational integrity via Mongoose schemas.", "3. Persistence Tier (Port 27017):")
    add_bullet(doc, " High-performance asynchronous FastAPI microservice. Houses the yfinance historical data collector, 30-feature technical preprocessor, dual-head XGBoost CUDA regressors, PyTorch Deep LSTM networks, and the validation-constrained Hybrid Ensemble comparator.", "4. Quantitative ML Microservice (Port 8000):")
    add_bullet(doc, " Specialized FastAPI microservice managing the financial conversational agent. Responsible for system prompt construction, anti-hallucination guardrail enforcement, context provider labeling, and Ollama HTTP session management.", "5. AI Assistant Microservice (Port 8001):")
    add_bullet(doc, " Local large language model execution host. Manages GPU memory allocation on the NVIDIA RTX 3050 (6GB VRAM), executes 4-bit quantized GGUF tensors of Qwen2.5-3B-Instruct, and exposes a high-speed local REST API.", "6. Local Inference Host (Port 11434):")

    add_h2(doc, "4.3 Data Flow Diagrams (DFD Level 0 & Level 1)")
    add_p(
        doc,
        "Figure 4.1 illustrates the Level 0 Context Data Flow Diagram, highlighting the boundary between the TradeX AI platform, external market data "
        "providers (Finnhub and Yahoo Finance), the client browser, and the underlying local hardware inference engine."
    )

    dfd0_text = (
        "+---------------------------------------------------------------------------------------------------+\n"
        "|                                     LEVEL 0 CONTEXT DFD DIAGRAM                                   |\n"
        "+---------------------------------------------------------------------------------------------------+\n"
        "                                      [Finnhub.io & yfinance APIs]\n"
        "                                                   |\n"
        "                                  Real-Time Quotes | Historical OHLCV Data\n"
        "                                                   v\n"
        "  [User Web Browser] <=== HTTP / JWT ===> ( 0. TradeX AI System ) <=== Mongoose ===> [MongoDB]\n"
        "                                                   ^\n"
        "                                                   |\n"
        "                                    Local REST     | Model Prompts / Generated Tokens\n"
        "                                                   v\n"
        "                                     [Local Ollama / Qwen2.5-3B LLM]\n"
        "+---------------------------------------------------------------------------------------------------+"
    )
    add_code_block(doc, dfd0_text)

    add_p(
        doc,
        "Figure 4.2 illustrates the Level 1 Data Flow Diagram, decomposing the TradeX AI system into its core functional sub-processes: Authentication (1.0), "
        "Market Telemetry & Watchlist (2.0), Machine Learning Stock Analysis (3.0), Paper Trading Order Execution (4.0), and Conversational Tutoring (5.0)."
    )

    dfd1_text = (
        "+---------------------------------------------------------------------------------------------------+\n"
        "|                                      LEVEL 1 DETAILED DFD DIAGRAM                                 |\n"
        "+---------------------------------------------------------------------------------------------------+\n"
        "  [User] ---> (1.0 Authenticate) ----------> [Users Collection]\n"
        "     |             |\n"
        "     |             v Sets JWT Cookie\n"
        "     |-----> (2.0 Market Query) -----------> [Finnhub Proxy] ---> [Watchlists Collection]\n"
        "     |             |\n"
        "     |             v Trigger ML Pipeline\n"
        "     |-----> (3.0 AI Stock Analysis) ------> [ML Service 8000] ---> [Raw Data / Feature Files]\n"
        "     |                                            |             ---> [Trained XGBoost / LSTM]\n"
        "     |                                            v Returns Return-Based Forecasts\n"
        "     |-----> (4.0 Paper Order Execution) --> (Validate Cash/Qty)\n"
        "     |                                            | Updates Holdings & Cash Balance\n"
        "     |                                            +--------------> [Portfolios Collection]\n"
        "     |                                            +--------------> [Transactions Collection]\n"
        "     |\n"
        "     +-----> (5.0 Conversational Chat) ----> [AI Assistant 8001] -> [Ollama Qwen2.5-3B (11434)]\n"
        "+---------------------------------------------------------------------------------------------------+"
    )
    add_code_block(doc, dfd1_text)

    add_h2(doc, "4.4 System Process Flowcharts")
    add_p(
        doc,
        "To understand the exact execution sequences across distributed services, Figures 4.3 through 4.5 document the process flowcharts for "
        "Authentication, Paper Order Execution, and AI Stock Analysis."
    )

    add_h3(doc, "4.4.1 Authentication & Session Verification Flowchart")
    auth_flow = (
        "[User Submits Email & Password]\n"
        "               |\n"
        "               v\n"
        "[Express /api/auth/login Receives POST Payload]\n"
        "               |\n"
        "               v\n"
        "[Query MongoDB 'users' Collection by Email]\n"
        "       /               \\\n"
        "  (User Not Found)     (User Exists)\n"
        "       |                       |\n"
        "       v                       v\n"
        "[Return HTTP 401]    [Compare Bcrypt Hash: bcrypt.compare()]\n"
        "                               /               \\\n"
        "                        (Password Mismatch)   (Password Valid)\n"
        "                               |                       |\n"
        "                               v                       v\n"
        "                       [Return HTTP 401]     [Generate Signed JWT Token (24h Expiry)]\n"
        "                                                       |\n"
        "                                                       v\n"
        "                                             [Set HTTP-Only SameSite Cookie]\n"
        "                                                       |\n"
        "                                                       v\n"
        "                                             [Return HTTP 200 + User Profile]"
    )
    add_code_block(doc, auth_flow)

    add_h3(doc, "4.4.2 Paper Trading Virtual Buy Order Execution Flowchart")
    trade_flow = (
        "[User Submits BUY Order (Symbol, Quantity, Price)]\n"
        "               |\n"
        "               v\n"
        "[Express Middleware Validates JWT Session & Input Regex]\n"
        "               |\n"
        "               v\n"
        "[Fetch User Portfolio Document from MongoDB]\n"
        "               |\n"
        "               v\n"
        "[Calculate Total Cost = Quantity * ExecutedPrice]\n"
        "               |\n"
        "               v\n"
        "     < Is CashBalance >= TotalCost ? >\n"
        "            /                   \\\n"
        "         (No)                  (Yes)\n"
        "          |                       |\n"
        "          v                       v\n"
        "[Reject: HTTP 400 Insufficient] [Deduct CashBalance: Balance = Balance - TotalCost]\n"
        "                                  | \n"
        "                                  v\n"
        "                        < Holding Already Exists ? >\n"
        "                               /               \\\n"
        "                            (Yes)              (No)\n"
        "                              |                  |\n"
        "                              v                  v\n"
        "               [Recompute Weighted Avg Cost]   [Create New Holding Document]\n"
        "               New_Avg = (OldQ*OldA + Q*P)/(OldQ+Q]\n"
        "                              |                  |\n"
        "                              +--------+---------+\n"
        "                                       |\n"
        "                                       v\n"
        "                         [Insert Audit Log to 'transactions']\n"
        "                                       |\n"
        "                                       v\n"
        "                         [Commit Atomic MongoDB Transaction]\n"
        "                                       |\n"
        "                                       v\n"
        "                         [Return HTTP 200 + Updated Portfolio]"
    )
    add_code_block(doc, trade_flow)

    add_h2(doc, "4.5 Inter-Service Network Communication Protocols")
    add_p(
        doc,
        "Network communication in TradeX AI uses standardized, secure transport layers: "
        "(1) **Browser to Backend Gateway**: Communicates over standard HTTP/1.1 REST using JSON serialization, secured by CORS origin policies and "
        "HTTP-only cookies. (2) **Gateway to ML Microservice**: Local HTTP socket requests over `http://127.0.0.1:8000` with 30-second timeouts. "
        "(3) **Gateway to AI Assistant Microservice**: Local HTTP socket requests over `http://127.0.0.1:8001` with extended 60-second timeouts "
        "accommodating long LLM generation sequences. (4) **AI Assistant to Ollama**: Direct local REST loopback over `http://127.0.0.1:11434/api/chat`."
    )

    # =========================================================================
    # CHAPTER 5: TECHNOLOGY STACK AND SELECTION JUSTIFICATION
    # =========================================================================
    add_h1(doc, "CHAPTER 5: TECHNOLOGY STACK AND SELECTION JUSTIFICATION")

    add_h2(doc, "5.1 Frontend Engineering: React 18, Vite, Tailwind CSS")
    add_p(
        doc,
        "The presentation tier is engineered using React 18, the industry standard declarative JavaScript library for building component-driven single-page "
        "applications. React's Virtual DOM reconciliation engine ensures that high-frequency market quote updates and interactive charting animations render "
        "smoothly without triggering full-page browser repaints. Vite was selected as the build tool and development server due to its native ES Modules "
        "architecture, providing millisecond-level Hot Module Replacement (HMR) and optimized Rollup production bundling."
    )
    add_p(
        doc,
        "Tailwind CSS was chosen for interface styling because its utility-first methodology eliminates bulky external CSS stylesheets and guarantees "
        "consistent design tokens (typography scales, border radii, color palettes). Financial indicators require instant visual legibility; Tailwind's "
        "arbitrary value support and responsive modifier classes enable clean rendering across mobile, tablet, and desktop viewports. Axios handles client HTTP "
        "requests, configured with centralized response interceptors that automatically capture network disconnects and format human-readable error messages."
    )

    add_h2(doc, "5.2 Backend Gateway: Node.js, Express, JWT, Helmet")
    add_p(
        doc,
        "Node.js was selected for the main application gateway because its event-driven, non-blocking asynchronous I/O model is uniquely suited for handling "
        "concurrent API requests, market data polling, and microservice proxying. Express.js provides a minimalist, robust routing middleware framework. "
        "Helmet is integrated to inject HTTP security headers (Content Security Policy, X-Frame-Options, X-Content-Type-Options) to protect against clickjacking "
        "and cross-site scripting."
    )
    add_p(
        doc,
        "Authentication is implemented using JSON Web Tokens (JWT) signed with SHA-256 HMAC and encrypted user passwords using bcrypt (10 salt rounds). "
        "Unlike vulnerable local storage approaches, TradeX AI stores JWT tokens exclusively inside HTTP-only, SameSite cookies, making it virtually "
        "impossible for malicious third-party scripts to access the user's active session token."
    )

    add_h2(doc, "5.3 Database Architecture: MongoDB, Mongoose ODM")
    add_p(
        doc,
        "MongoDB was selected as the persistence engine due to its flexible document-oriented BSON format. In financial applications, user portfolios contain "
        "nested arrays of equity holdings with dynamic technical statistics, historical cost bases, and variable transaction metadata. A relational database "
        "would require complex multi-table JOIN operations across users, portfolios, holdings, and transactions on every portfolio refresh. In MongoDB, "
        "holdings and portfolio values are efficiently indexed and queried using Mongoose Object Document Mapping (ODM), providing strict schema validation, "
        "type casting, and business logic middleware."
    )

    add_h2(doc, "5.4 Machine Learning & Deep Learning: Python, Scikit-learn, XGBoost, PyTorch")
    add_p(
        doc,
        "Python 3.11 serves as the foundational runtime for quantitative modeling due to its extensive scientific computing ecosystem: "
        "(1) **Pandas and NumPy** provide high-performance vectorized operations for multi-year OHLCV tabular manipulation and rolling indicator math; "
        "(2) **Scikit-learn** provides robust, leakage-free data preprocessing pipelines (`MinMaxScaler`, chronological splits, metric evaluation functions); "
        "(3) **XGBoost (eXtreme Gradient Boosting)** executes regularized gradient-boosted decision trees, compiled with CUDA support for rapid GPU "
        "histogram tree construction; (4) **PyTorch 2.4** powers the recurrent sequence modeling pipeline, managing multi-layer LSTM cell state transitions, "
        "Adam optimization, and dynamic tensor autograd calculation; and (5) **FastAPI** exposes Python functions as high-throughput REST endpoints "
        "utilizing Pydantic data contract validation."
    )

    add_h2(doc, "5.5 Conversational AI Infrastructure: Ollama, Qwen2.5-3B-Instruct")
    add_p(
        doc,
        "To provide intelligent conversational tutoring without incurring cloud API costs or leaking private student portfolios, TradeX AI deploys "
        "**Qwen2.5-3B-Instruct** locally using **Ollama**. Qwen2.5-3B is an advanced open-weights instruction-tuned language model developed by Alibaba Cloud, "
        "exhibiting exceptional reasoning and mathematical comprehension at a compact parameter scale. When compiled into 4-bit quantized GGUF format (Q4_K_M), "
        "the model requires only ~2.2 GB of VRAM, fitting comfortably within the 6.0 GB VRAM boundary of an NVIDIA GeForce RTX 3050 Laptop GPU while leaving "
        "ample headroom for system desktop compositing and PyTorch tensor allocations."
    )

    # =========================================================================
    # CHAPTER 6: STOCK MARKET FUNDAMENTALS AND FINANCIAL TERMINOLOGY
    # =========================================================================
    add_h1(doc, "CHAPTER 6: STOCK MARKET FUNDAMENTALS AND FINANCIAL TERMINOLOGY")

    add_h2(doc, "6.1 Equity Fundamentals and Market Microstructure")
    add_p(
        doc,
        "A **Stock** (or equity share) represents fractional ownership in a publicly traded corporation. When an enterprise issues equity through an "
        "Initial Public Offering (IPO), investors purchase shares, thereby providing capital to the business in exchange for voting rights and claims on future "
        "residual earnings (dividends and capital appreciation). Stocks are listed and traded on secondary electronic exchanges (such as NSE and BSE in India; "
        "NYSE and NASDAQ in the United States)."
    )
    add_p(
        doc,
        "The **Market Microstructure** describes the mechanisms through which buy orders and sell orders interact to determine asset prices. The **Bid Price** "
        "denotes the highest price a prospective buyer is willing to commit; the **Ask Price** (or Offer) denotes the lowest price a prospective seller will "
        "accept. The difference between them is the **Bid-Ask Spread**, reflecting market liquidity. A liquid equity exhibits narrow spreads and deep order books, "
        "permitting large transaction volumes without drastic price slippage."
    )
    add_p(
        doc,
        "Every trading session generates standardized chronological price records known as **OHLCV**: "
        "(1) **Open ($O$)**: The price at the first trade of the interval; (2) **High ($H$)**: The maximum price achieved; (3) **Low ($L$)**: The minimum "
        "price recorded; (4) **Close ($C$)**: The final settlement price; and (5) **Volume ($V$)**: The total cumulative count of shares transacted. In market "
        "sentiment, a **Bull Market** denotes sustained upward price expansion driven by investor optimism, whereas a **Bear Market** denotes sustained downward "
        "price contraction exceeding 20% from recent cycle peaks."
    )

    add_h2(doc, "6.2 Fundamental Analysis Ratios and Mathematical Formulations")
    add_p(
        doc,
        "Fundamental analysis assesses an equity's intrinsic valuation by examining financial statements, earnings reports, and macroeconomic drivers. "
        "TradeX AI incorporates and educates users on key valuation ratios:"
    )

    add_h3(doc, "6.2.1 Price-to-Earnings (P/E) Ratio and Earnings Per Share (EPS)")
    add_p(
        doc,
        "The P/E ratio indicates how much capital investors are willing to pay per dollar of net company earnings. Earnings Per Share (EPS) represents "
        "net corporate profit divided by total outstanding shares:"
    )
    add_equation_box(doc, "EPS = \\frac{\\text{Net Income} - \\text{Preferred Dividends}}{\\text{Weighted Average Common Shares Outstanding}}", "6.1")
    add_equation_box(doc, "\\text{P/E Ratio} = \\frac{\\text{Current Market Price Per Share}}{\\text{Earnings Per Share (EPS)}}", "6.2")
    add_p(
        doc,
        "Numerical Example: If Apple Inc. (AAPL) trades at $240.00 per share with an EPS of $6.00, its P/E ratio is 240 / 6 = 40.0x. This indicates that "
        "investors are paying $40 for every $1 of annual earnings, reflecting high market expectations for technological growth."
    )

    add_h3(doc, "6.2.2 Price-to-Book (P/B) Ratio and Market Capitalization")
    add_p(
        doc,
        "The P/B ratio compares market valuation to the company's net accounting book value (total assets minus total liabilities):"
    )
    add_equation_box(doc, "\\text{Book Value Per Share (BVPS)} = \\frac{\\text{Total Stockholders' Equity}}{\\text{Total Shares Outstanding}}", "6.3")
    add_equation_box(doc, "\\text{P/B Ratio} = \\frac{\\text{Current Market Price Per Share}}{\\text{BVPS}}", "6.4")
    add_equation_box(doc, "\\text{Market Capitalization} = \\text{Current Share Price} \\times \\text{Total Outstanding Shares}", "6.5")

    add_h2(doc, "6.3 Technical Analysis Indicators, Oscillators, and Formulas")
    add_p(
        doc,
        "Technical analysis assumes that historical price action and volume patterns repeat over time due to collective human psychology. "
        "TradeX AI engineers thirty technical features based on foundational quantitative formulas:"
    )

    add_h3(doc, "6.3.1 Simple Moving Average (SMA) and Exponential Moving Average (EMA)")
    add_p(
        doc,
        "The Simple Moving Average calculates the unweighted arithmetic mean over an $n$-period lookback window, smoothing out short-term price noise:"
    )
    add_equation_box(doc, "\\text{SMA}_n(t) = \\frac{1}{n} \\sum_{i=0}^{n-1} P_{t-i}", "6.6")
    add_p(
        doc,
        "The Exponential Moving Average assigns exponentially decreasing weights to older observations, reacting faster to sudden trend inflections. "
        "The weighting multiplier $\\alpha$ is defined as $2 / (n + 1)$:"
    )
    add_equation_box(doc, "\\text{EMA}_n(t) = \\alpha P_t + (1 - \\alpha) \\text{EMA}_n(t-1), \\quad \\alpha = \\frac{2}{n + 1}", "6.7")

    add_h3(doc, "6.3.2 Relative Strength Index (RSI)")
    add_p(
        doc,
        "The RSI is a bounded momentum oscillator (ranging from 0 to 100) developed by J. Welles Wilder. It evaluates internal price momentum by comparing "
        "the magnitude of recent upward gains against recent downward losses over a standard 14-period window:"
    )
    add_equation_box(doc, "\\text{RSI}_{14} = 100 - \\left[ \\frac{100}{1 + \\text{RS}} \\right], \\quad \\text{RS} = \\frac{\\text{Smoothed Average Gain}}{\\text{Smoothed Average Loss}}", "6.8")
    add_p(
        doc,
        "Interpretation: An RSI exceeding 70 denotes an **Overbought** condition, signaling potential exhaustion or mean-reverting pullback; an RSI below 30 "
        "denotes an **Oversold** condition, signaling potential buying interest or technical bounce."
    )

    add_h3(doc, "6.3.3 Moving Average Convergence Divergence (MACD)")
    add_p(
        doc,
        "The MACD oscillator measures the interaction between short-term and medium-term exponential moving averages (typically 12-period and 26-period):"
    )
    add_equation_box(doc, "\\text{MACD Line}(t) = \\text{EMA}_{12}(t) - \\text{EMA}_{26}(t)", "6.9")
    add_equation_box(doc, "\\text{Signal Line}(t) = \\text{EMA}_9(\\text{MACD Line}(t))", "6.10")
    add_equation_box(doc, "\\text{MACD Histogram}(t) = \\text{MACD Line}(t) - \\text{Signal Line}(t)", "6.11")

    add_h2(doc, "6.4 Portfolio Management Terminology and Cost Accounting")
    add_p(
        doc,
        "To manage equity capital safely, investors must track core portfolio metrics: "
        "(1) **Cash Balance**: Liquid virtual capital available to purchase shares; (2) **Holdings**: The specific equity assets currently possessed; "
        "(3) **Weighted Average Cost Basis (WAC)**: The true average dollar acquisition price per share across multiple sequential purchases; "
        "(4) **Unrealized Profit/Loss**: The floating gain or loss on open positions if liquidated at current market prices; and "
        "(5) **Realized Profit/Loss**: The finalized, closed dollar gain or loss permanently locked in upon executing a sell transaction."
    )

    # =========================================================================
    # CHAPTER 7: MARKET DATA INTEGRATION AND REPUTATION LAYER
    # =========================================================================
    add_h1(doc, "CHAPTER 7: MARKET DATA INTEGRATION AND REPUTATION LAYER")

    add_h2(doc, "7.1 Finnhub REST API Integration for Real-Time Quotes")
    add_p(
        doc,
        "Live market quotes on TradeX AI are powered by the **Finnhub Stock API**. Finnhub provides real-time market telemetry sourced directly from US "
        "stock exchanges (NASDAQ, NYSE). The platform interfaces with the `/quote` endpoint, ingesting current price ($c$), change ($d$), percent change ($dp$), "
        "day high ($h$), day low ($l$), open price ($o$), and previous settlement close ($pc$). Company fundamentals (sector, shares outstanding, market cap) "
        "are ingested via the `/stock/profile2` endpoint."
    )

    add_h2(doc, "7.2 Yahoo Finance (yfinance) for Multi-Year Historical OHLCV")
    add_p(
        doc,
        "While Finnhub supplies live on-demand ticker quotes, training machine learning models requires extensive, continuous multi-year historical archives. "
        "TradeX AI integrates `yfinance` inside the ML microservice (`ml-service/data_collector/historical_download.py`) to systematically ingest up to "
        "10 years of split-adjusted, dividend-adjusted daily (`1d`) and weekly (`1wk`) OHLCV historical records for target equities (AAPL, AMZN, NVDA, TSLA, "
        "WMT, MCD). Downloaded files are persisted as validated CSV archives inside `ml-service/data/raw/yfinance/`."
    )

    add_h2(doc, "7.3 Server-Side Proxying and API Key Security")
    add_p(
        doc,
        "Exposing third-party API credentials in client-side React code is a severe security vulnerability. Malicious actors inspecting browser network traffic "
        "can extract raw API keys and exhaust the application's quota. TradeX AI strictly enforces a **Server-Side API Proxy Architecture**: the frontend client "
        "queries only the Express backend (`GET /api/market/quote/:symbol`), and the Express backend appends the private `FINNHUB_API_KEY` stored inside `backend/.env` "
        "before querying Finnhub over TLS. Client browsers never receive or possess the raw external API keys."
    )

    add_h2(doc, "7.4 Rate Limiting, Missing Candle Ingestion, and Stale Price Risks")
    add_p(
        doc,
        "External market APIs present operational challenges: free-tier Finnhub accounts enforce an upper limit of 60 requests per minute. To prevent throttling "
        "(HTTP 429 Too Many Requests), the backend implements in-memory caching: quote queries for the same ticker within a 15-second window return cached responses. "
        "Furthermore, if upstream market data is delayed or unavailable outside exchange hours (9:30 AM to 4:00 PM EST), TradeX AI explicitly presents the "
        "latest available reference candle and warns the user that values reflect previous session close prices, eliminating the risk of confusing stale prices "
        "with active trading action."
    )
