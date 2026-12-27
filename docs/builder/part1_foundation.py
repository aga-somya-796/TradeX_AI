"""
TradeX AI Documentation - Part 1: Foundation
Chapter 1: Introduction
Chapter 2: Objectives and Requirement Analysis
Chapter 3: Literature Review and Existing Systems
"""

from .helpers import add_h1, add_h2, add_h3, add_p, add_bullet, add_table_data


def build_part1_foundation(doc):
    # =========================================================================
    # CHAPTER 1: INTRODUCTION
    # =========================================================================
    add_h1(doc, "CHAPTER 1: INTRODUCTION", page_break_before=True)

    add_h2(doc, "1.1 Introduction to TradeX AI")
    add_p(
        doc,
        "The global financial landscape has experienced an unprecedented paradigm shift over the past decade, driven by "
        "rapid technological advancements, ubiquitous high-speed internet connectivity, and the democratization of digital asset "
        "markets. Equity markets represent one of the primary engines of economic capital formation and long-term individual wealth "
        "generation. However, while modern financial institutions and retail brokerage platforms have successfully minimized the friction "
        "required to place an order, they have fundamentally failed to bridge the cognitive and educational divide that separates novice "
        "participants from sound financial decision-making."
    )
    add_p(
        doc,
        "TradeX AI is conceived, architected, and engineered as an end-to-end, artificial intelligence-powered stock market analysis, "
        "learning, and paper-trading platform. Designed specifically to overcome the psychological, financial, and informational barriers "
        "encountered by beginner investors and undergraduate students, TradeX AI unifies live market telemetry, quantitative time-series "
        "machine learning algorithms, deep recurrent neural networks, a privacy-preserving local large language model (LLM), and a full-featured "
        "virtual paper-trading execution engine into a coherent, accessible web ecosystem. Rather than treating market participation as a "
        "gambling activity or a purely speculative enterprise, TradeX AI establishes an experiential sandbox where users can study technical "
        "and fundamental indicators, inspect machine learning feature attributions, contrast algorithmic forecasts against statistical persistence "
        "baselines, and practice order execution using $100,000 of simulated virtual capital without putting real money at risk."
    )

    add_h2(doc, "1.2 Background of Online Stock Trading Platforms")
    add_p(
        doc,
        "Historically, participating in equity trading required physical interaction with registered floor brokers, high transaction fee "
        "structures, and significant delays in order routing and settlement. The proliferation of electronic communication networks (ECNs) in "
        "the late 1990s and the subsequent rise of discount brokerages in India and globally (exemplified by Zerodha, Groww, Upstox, and Robinhood) "
        "revolutionized accessibility. By introducing zero-brokerage models on equity delivery and developing streamlined mobile interfaces, these "
        "platforms enabled millions of young individuals to open Demat accounts within minutes."
    )
    add_p(
        doc,
        "Despite this unprecedented retail participation, studies across regulatory bodies (such as the Securities and Exchange Board of India – SEBI) "
        "consistently report that over 85% to 90% of individual retail traders incur net financial losses in active equity derivatives and short-term trading. "
        "The root cause of this failure rate is not a lack of order-routing technology; rather, it is the absence of structured analytical competence, "
        "emotional discipline, and an objective comprehension of risk and volatility. Traditional platforms are designed for transactional churn, "
        "benefiting from frequent trading volume, whereas beginners desperately require educational scaffolding, simulated consequence-free practice, "
        "and objective predictive analytics."
    )

    add_h2(doc, "1.3 Evolution of AI in Financial Technology")
    add_p(
        doc,
        "Artificial Intelligence in finance has evolved across three distinct technological epochs. In the 1980s and 1990s, algorithmic finance was "
        "dominated by rule-based expert systems and linear statistical models (such as Autoregressive Integrated Moving Average, or ARIMA). While mathematically "
        "transparent, these models struggled to capture the non-linear dynamics, volatility clustering, and regime shifts characteristic of asset price distributions."
    )
    add_p(
        doc,
        "The second epoch emerged with the rise of non-linear machine learning algorithms, notably Support Vector Machines (SVM), Random Forests, and Gradient "
        "Boosted Decision Trees (XGBoost, LightGBM), alongside deep neural architectures (Recurrent Neural Networks and Long Short-Term Memory networks, or LSTMs). "
        "These models proved capable of ingesting high-dimensional technical indicator matrices, order flow parameters, and multi-period lags to uncover subtle "
        "predictive patterns in financial time series."
    )
    add_p(
        doc,
        "The current third epoch is characterized by the convergence of quantitative predictive modeling with generative artificial intelligence and Large "
        "Language Models (LLMs). While quantitative models excel at numerical regression and directional classification, generative models possess the "
        "semantic ability to deconstruct complex technical outputs into plain, beginner-friendly explanations. TradeX AI leverages this modern convergence: "
        "gradient-boosted trees and deep recurrent networks handle numerical market telemetry, while a local instruction-tuned LLM acts as an interactive "
        "financial tutor."
    )

    add_h2(doc, "1.4 Need for Intelligent Stock Market Learning Platforms")
    add_p(
        doc,
        "A critical disconnect exists between academic financial theory and real-world trading practice. In classroom environments, students are taught "
        "the Efficient Market Hypothesis (EMH), Capital Asset Pricing Model (CAPM), and fundamental valuation formulas in an abstract, static manner. In contrast, "
        "live markets are dynamic, emotional, and noisy. Beginners who transition directly from theory to real-money trading frequently suffer devastating capital "
        "losses due to cognitive biases, such as overconfidence, loss aversion, and the disposition effect."
    )
    add_p(
        doc,
        "An intelligent learning platform must satisfy three simultaneous criteria: (1) it must reflect authentic market realities through live price feeds and "
        "real historical data; (2) it must eliminate personal capital risk through realistic simulated paper trading; and (3) it must provide continuous analytical "
        "guidance through machine learning insights and on-demand conversational explanations. TradeX AI was explicitly engineered to fulfill this tri-fold mandate."
    )

    add_h2(doc, "1.5 Motivation Behind TradeX AI")
    add_p(
        doc,
        "The primary motivation behind TradeX AI stems from our direct observations as computer science and engineering students specializing in Artificial "
        "Intelligence and Machine Learning. We recognized that while sophisticated machine learning libraries (such as PyTorch and XGBoost) and open-source large "
        "language models (such as Qwen) were transforming enterprise quantitative hedge funds, the average individual retail investor had access only to basic charting "
        "software or paid, black-box 'stock tipping' advisory services."
    )
    add_p(
        doc,
        "We sought to engineer an open, verifiable, and transparent platform that empowers learners to inspect how quantitative features (such as RSI, MACD, and "
        "volatility spreads) are calculated, how machine learning models assign weights to these features, how hybrid ensemble models combine predictions, and "
        "how a local conversational AI assistant can demystify jargon without charging exorbitant subscription fees or leaking private financial prompts to external "
        "cloud corporations."
    )

    add_h2(doc, "1.6 Problem Statement")
    add_p(
        doc,
        "Retail stock market education is fundamentally fragmented, high-risk, and inaccessible to beginner investors. Existing commercial brokerage applications "
        "provide transactional execution but lack integrated artificial intelligence decision support and educational guidance. Conversely, general-purpose "
        "AI chatbots (such as ChatGPT or Gemini) lack live market portfolio awareness and can hallucinate fictitious financial data. Furthermore, existing paper-trading "
        "simulators treat trading as a game without providing mathematical feature attribution, algorithmic price forecasting, or objective benchmark comparisons. "
        "Consequently, novice investors enter volatile capital markets unprepared, leading to widespread financial losses and poor capital allocation."
    )

    add_h2(doc, "1.7 Proposed Solution")
    add_p(
        doc,
        "TradeX AI resolves this critical problem by synthesizing four functional capabilities into a unified, secure web platform: "
    )
    add_bullet(doc, " Provides real-time quotes, 52-week statistics, interactive candlestick visualizations, and company profiles via Finnhub REST telemetry.", "1. Live Market Intelligence:")
    add_bullet(doc, " An automated data pipeline that downloads multi-year historical OHLCV data (yfinance), cleans invalid ticks, constructs 30 engineered technical features, and trains dual-head XGBoost regressors and PyTorch Deep LSTM sequence forecasters.", "2. Quantitative ML & DL Forecasting:")
    add_bullet(doc, " Combines XGBoost and LSTM predictions using validation MSE-minimizing weights (strictly bounded to [0.05, 0.95] to prevent test-set leakage) and benchmarks performance against a statistical Naive Persistence Baseline.", "3. Hybrid Meta-Ensemble:")
    add_bullet(doc, " A local, privacy-preserving conversational tutor powered by Qwen2.5-3B-Instruct running on consumer GPU hardware via Ollama, governed by strict anti-hallucination prompts and paper-trading disclaimers.", "4. Conversational AI Assistant:")
    add_bullet(doc, " A rigorous virtual wallet ($100,000 demo cash) supporting atomic Buy/Sell execution, dynamic weighted average cost basis accounting, transaction history audits, and real-time unrealized/realized P/L calculation.", "5. Experiential Paper Trading:")

    add_h2(doc, "1.8 Project Scope")
    add_p(
        doc,
        "The scope of TradeX AI encompasses the complete software lifecycle of a distributed financial technology web application, including front-end UI/UX "
        "engineering, REST API gateway construction, database schema design, machine learning feature engineering, deep learning sequence modeling, local LLM "
        "runtime integration, and comprehensive empirical validation on historical equity data (including major benchmark equities such as AAPL, AMZN, NVDA, TSLA, "
        "WMT, and MCD). The platform operates strictly in an educational, paper-trading simulation mode; it does not connect to live banking payment gateways, "
        "execute real money transactions, or provide certified investment advisory services."
    )

    add_h2(doc, "1.9 Target Users and Stakeholders")
    add_p(
        doc,
        "TradeX AI is purposefully designed to serve four key stakeholder groups: (1) Undergraduate students in Computer Science, Data Science, and Financial "
        "Engineering seeking to understand applied AI in market time-series; (2) Novice retail investors seeking a safe, realistic sandbox to test trading "
        "strategies before committing personal savings; (3) Academic educators and university laboratories desiring a comprehensive demonstration platform "
        "illustrating modern microservices, machine learning pipelines, and local LLM deployment; and (4) FinTech researchers analyzing the comparative "
        "generalization limits of tree-based ensembles versus deep recurrent networks on financial assets."
    )

    add_h2(doc, "1.10 Main Contributions of the Project")
    add_p(doc, "The key engineering and academic contributions delivered by TradeX AI include:")
    add_bullet(doc, " Designed and implemented a resilient, four-tier microservices architecture coordinating React 18, Node.js Express, MongoDB, FastAPI ML services, FastAPI AI services, and Ollama local LLM inference.", "1. Decoupled Microservices Architecture:")
    add_bullet(doc, " Developed an automated pipeline calculating 30 standardized technical features (trend, momentum, volatility, and multi-period lags) strictly enforced via chronological 70/15/15 train-validation-test splits to guarantee zero data leakage.", "2. Rigorous Leakage-Free Preprocessing:")
    add_bullet(doc, " Replaced fragile direct close price extrapolation with economically grounded percentage return forecasting, scaling predicted returns by latest verified actual candle close prices to guarantee non-negative, realistic price trajectories.", "3. Return-Based Price Reconstruction:")
    add_bullet(doc, " Implemented a validation-constrained hybrid ensemble optimization routine and benchmarked models against a Naive Baseline, honestly reporting cases where standalone XGBoost outperformed the hybrid model.", "4. Empirical Benchmarking & Model Honesty:")
    add_bullet(doc, " Deployed Qwen2.5-3B-Instruct in 4-bit quantized GGUF format locally on consumer hardware (NVIDIA RTX 3050 6GB GPU), achieving sub-2-second generation latency, zero recurring API costs, total privacy, and graceful standby error handling.", "5. Local Generative AI Integration:")
    add_bullet(doc, " Implemented an mathematically verified virtual order execution engine tracking weighted average cost basis across multiple partial buys and calculating exact realized capital gains upon partial or complete selling.", "6. Mathematically Rigorous Paper Trading:")

    # =========================================================================
    # CHAPTER 2: OBJECTIVES AND REQUIREMENT ANALYSIS
    # =========================================================================
    add_h1(doc, "CHAPTER 2: OBJECTIVES AND REQUIREMENT ANALYSIS")

    add_h2(doc, "2.1 Primary and Secondary Objectives")
    add_p(
        doc,
        "The overarching objective of the TradeX AI project is to construct, evaluate, and deploy a robust, secure, and educational stock market "
        "intelligence and simulation platform. This core mission is partitioned into targeted technical and academic objectives:"
    )
    add_bullet(doc, "To construct a responsive, modular web client enabling users to search equities, view live quotes, examine technical charts, manage watchlists, track virtual portfolios, and query an AI tutor.", "Primary Objective 1 (Interface):")
    add_bullet(doc, "To implement an automated historical dataset ingestion, sanitization, and 30-feature technical indicator engineering pipeline operating on chronological splits with strict look-ahead bias prevention.", "Primary Objective 2 (Data Pipeline):")
    add_bullet(doc, "To train and benchmark GPU-accelerated XGBoost models and PyTorch Deep LSTM networks on multi-year equity telemetry, evaluating return forecasting and directional classification against statistical baselines.", "Primary Objective 3 (ML & DL):")
    add_bullet(doc, "To integrate a local, quantized generative language model (Qwen2.5-3B-Instruct via Ollama) providing low-latency, context-aware financial explanations with strict anti-hallucination boundaries.", "Primary Objective 4 (Conversational AI):")
    add_bullet(doc, "To develop an atomic paper-trading accounting engine supporting market order execution, weighted average cost basis tracking, and realized/unrealized P/L calculation over a $100,000 virtual balance.", "Primary Objective 5 (Paper Trading):")

    add_h2(doc, "2.2 Comprehensive Functional Requirements (FR-01 to FR-21)")
    add_p(
        doc,
        "To ensure complete clarity and traceability throughout the engineering lifecycle, TradeX AI defines twenty-one explicit functional requirements:"
    )

    fr_data = [
        ("FR-01", "User Registration", "Allow new users to create accounts using name, email, and password with client/server validation and bcrypt password hashing."),
        ("FR-02", "User Authentication", "Verify user credentials and establish stateless sessions via signed JSON Web Tokens (JWT) stored in HTTP-only, SameSite cookies."),
        ("FR-03", "User Dashboard", "Present an overview of market indices, portfolio net worth, allocation breakdown, top gainers/losers, and recent virtual transactions."),
        ("FR-04", "Stock Search", "Enable real-time ticker and company name searching across US exchanges using debounced Finnhub search telemetry."),
        ("FR-05", "Stock Details Display", "Display live price, day change, 52-week high/low, open/high/low/close telemetry, market cap, and interactive candlestick charts."),
        ("FR-06", "Market Telemetry Ingestion", "Fetch and normalize real-time equity quotes from Finnhub API while caching responses to respect rate limits."),
        ("FR-07", "Watchlist Management", "Allow authenticated users to add or remove stock tickers from a persistent, user-isolated watchlist collection in MongoDB."),
        ("FR-08", "Historical Data Ingestion", "Download up to 10 years of verified OHLCV historical daily and weekly price data via yfinance and store in CSV archives."),
        ("FR-09", "AI Stock Analyzer Interface", "Provide an analytical dashboard presenting 30 engineered features, model training statuses, and prediction comparisons."),
        ("FR-10", "Data Cleaning & Sanitization", "Automate dropping of duplicate timestamps, sorting by trading date, flattening MultiIndex columns, and removing non-numeric anomalies."),
        ("FR-11", "Technical Indicator Engineering", "Derive SMA (5, 10, 20, 50), EMA (12, 26), RSI (14), MACD, Volatility, Range, and multi-period lags across chronological splits."),
        ("FR-12", "XGBoost Regression Training", "Train dual-head gradient boosted decision trees (Close and Return heads) leveraging GPU histogram acceleration (tree_method='hist')."),
        ("FR-13", "PyTorch LSTM Sequence Model", "Train a 2-layer Deep LSTM network on 60-day sliding lookback windows to capture temporal sequence dependencies in normalized features."),
        ("FR-14", "Hybrid Ensemble Optimization", "Optimize blending weights (w_xgb, w_lstm) using validation set MSE minimization and persist metadata for cold-start loading."),
        ("FR-15", "Return-Based Close Prediction", "Reconstruct forecasted closing prices using latest actual reference closes: Predicted_Close = Actual_Close * (1 + Predicted_Return)."),
        ("FR-16", "AI Investment Assistant Chat", "Provide an interactive conversational UI communicating with local Qwen2.5-3B-Instruct for financial concept clarification."),
        ("FR-17", "Virtual Buy Order Execution", "Execute simulated Buy market orders, verifying sufficient cash balance, deducting total cost, and updating weighted average purchase price."),
        ("FR-18", "Virtual Sell Order Execution", "Execute simulated Sell orders, verifying sufficient share ownership, crediting proceeds, and calculating exact realized Profit/Loss."),
        ("FR-19", "Portfolio Cost & Value Accounting", "Continuously calculate total invested capital, current market value of holdings, unrealized dollar P/L, and percentage return on investment."),
        ("FR-20", "Immutable Transaction Audit", "Record an unalterable history log for every simulated order, storing ticker, type, quantity, executed price, and ISO 8601 timestamp."),
        ("FR-21", "Asynchronous Job Tracking", "Track historical download and model training jobs via MongoDB AnalysisJob documents with polling endpoints and timeout handling.")
    ]

    add_table_data(doc, ["Req ID", "Feature Name", "Functional Specification Description"], fr_data, [0.8, 1.8, 4.0], "Table 2.1: Functional Requirements Specification (FR-01 to FR-21)")

    add_h2(doc, "2.3 Non-Functional Requirements")
    add_p(
        doc,
        "TradeX AI enforces strict non-functional constraints to ensure industrial-grade software engineering quality:"
    )
    add_bullet(doc, " The React single-page application initial bundle must load in under 2.0 seconds over broadband. Model inference queries must return within 2.5 seconds, and conversational chat responses within 8.0 seconds on local GPU hardware.", "1. Performance & Latency:")
    add_bullet(doc, " The decoupled microservices architecture allows independent vertical and horizontal scaling. The Node.js API gateway handles asynchronous I/O concurrently, while FastAPI services leverage multi-worker Uvicorn configurations.", "2. Scalability:")
    add_bullet(doc, " Complete protection against OWASP Top 10 vulnerabilities. Passwords hashed using bcrypt; JWT tokens stored in HTTP-only, SameSite cookies; Helmet HTTP headers enabled; input symbols validated against strict alphanumeric regexes.", "3. Security & Integrity:")
    add_bullet(doc, " If the local Ollama LLM daemon is offline or a model is uninstalled, the AI Assistant service must not crash; it must return a graceful standby notice with clear startup guidance.", "4. Fault Tolerance & Graceful Degradation:")
    add_bullet(doc, " Complete user data isolation in MongoDB. Users can access only their own portfolios, watchlists, and transaction histories. Virtual balance updates and holdings modifications are executed atomically.", "5. Data Consistency:")
    add_bullet(doc, " Clean visual financial design utilizing Tailwind CSS, responsive typography, intuitive color-coded gain/loss badges (emerald for profit, rose for loss), and screen-reader accessible form controls.", "6. Usability & Accessibility:")

    add_h2(doc, "2.4 Verified Hardware and Software Specifications")
    add_p(
        doc,
        "To uphold scientific integrity, TradeX AI explicitly separates the actual verified development environment from minimum recommended specifications:"
    )

    env_data = [
        ("Component", "Verified Development Environment", "Minimum Recommended Requirement"),
        ("Operating System", "Microsoft Windows 11 Home (Build 26300, 64-bit)", "Windows 10/11 (64-bit) or Ubuntu Linux 22.04 LTS"),
        ("Processor (CPU)", "AMD Ryzen 5 / Intel Core i5 (12-Thread x86_64)", "Intel Core i5 / AMD Ryzen 5 (4+ Cores)"),
        ("System Memory (RAM)", "16.0 GB DDR4/DDR5 Dual-Channel", "8.0 GB RAM (16.0 GB recommended for LLM caching)"),
        ("Graphics Processor (GPU)", "NVIDIA GeForce RTX 3050 Laptop GPU (6.0 GB VRAM)", "NVIDIA GPU with 4GB+ VRAM (or CPU fallback mode)"),
        ("CUDA & Driver Version", "CUDA 12.4, NVIDIA Driver Version 551.76", "CUDA 11.8+ or 12.x compatible driver"),
        ("Python Runtime", "Python 3.11.9 (64-bit) in isolated virtual environments", "Python 3.10 or 3.11 (64-bit)"),
        ("Node.js Runtime", "Node.js v18.x / v20.x with npm 10.x", "Node.js 18.17.0+ LTS"),
        ("Database Server", "MongoDB Community Server 7.0 (Localhost:27017)", "MongoDB 6.0+ or MongoDB Atlas Cloud"),
        ("Inference Host", "Ollama v0.31.2 Windows Desktop & CLI Daemon", "Ollama 0.3.0+ or llama.cpp server"),
        ("Target Large Language Model", "Qwen2.5-3B-Instruct (4-bit quantized GGUF, ~2.2 GB VRAM)", "qwen2.5:3b or llama3.2:1b"),
        ("Web Browser", "Google Chrome 128+, Microsoft Edge 128+", "Any modern Chromium or Firefox browser")
    ]

    add_table_data(doc, ["Subsystem", "Verified Development Environment", "Minimum Recommended Spec"], env_data, [1.5, 2.7, 2.4], "Table 2.2: Verified Hardware and Software Environment Specifications")

    # =========================================================================
    # CHAPTER 3: LITERATURE REVIEW AND EXISTING SYSTEMS
    # =========================================================================
    add_h1(doc, "CHAPTER 3: LITERATURE REVIEW AND EXISTING SYSTEMS")

    add_h2(doc, "3.1 Online Brokerage Platforms: Groww, Zerodha, Upstox")
    add_p(
        doc,
        "The contemporary Indian retail trading ecosystem is dominated by modern discount brokerages such as Zerodha (Kite), Groww, and Upstox. "
        "These platforms pioneered low-cost trading by leveraging the National Stock Exchange (NSE) and Bombay Stock Exchange (BSE) electronic APIs, "
        "providing users with instantaneous biometric authentication, unified payments interfaces (UPI) for fund transfers, interactive TradingView charts, "
        "and market watchlists."
    )
    add_p(
        doc,
        "However, academic analysis reveals a fundamental architectural limitation: these platforms are fundamentally **transactional engines**, not "
        "**educational ecosystems**. Their revenue models depend directly on trading volume (exchange turnover fees, intraday brokerage, margin funding). "
        "Consequently, their user interfaces are optimized to encourage rapid trading. They do not offer integrated machine learning feature importance "
        "breakdowns, algorithmic trend probabilities, statistical persistence benchmarks, or interactive conversational tutoring. A beginner opening an account "
        "on Zerodha or Groww is immediately exposed to real financial risk without any structured pedagogical framework."
    )

    add_h2(doc, "3.2 Conversational AI Financial Assistants: ChatGPT, Gemini")
    add_p(
        doc,
        "The advent of generative pre-trained transformers, exemplified by OpenAI's ChatGPT (GPT-4o) and Google's Gemini, has demonstrated remarkable "
        "capabilities in natural language reasoning, textual summarization, and conceptual explanation. When queried about financial definitions (such as "
        "'What is the difference between P/E ratio and P/B ratio?'), these models deliver coherent, grammatically articulate responses."
    )
    add_p(
        doc,
        "Nevertheless, general-purpose cloud LLMs exhibit critical deficiencies when applied to financial investment decision support: "
        "(1) **Hallucination of Numerical Data**: Cloud LLMs routinely fabricate plausible-sounding but fictitious stock prices, price targets, and earnings dates "
        "when queried without grounded Retrieval-Augmented Generation (RAG) context; (2) **Lack of Portfolio Grounding**: They have zero visibility into a user's "
        "actual holdings, cost basis, or paper-trading transactions; (3) **Data Privacy and API Costs**: Sending private trading prompts and portfolio values to "
        "third-party proprietary cloud APIs incurs recurring token fees and compromises user financial privacy; and (4) **Latency and Connectivity**: Cloud API calls "
        "introduce unpredictable network latency and can fail during upstream server outages. TradeX AI overcomes these limitations by hosting Qwen2.5-3B locally on "
        "consumer hardware with strict anti-hallucination system prompt guardrails."
    )

    add_h2(doc, "3.3 Machine Learning in Quantitative Stock Analysis")
    add_p(
        doc,
        "Extensive academic research has evaluated the efficacy of supervised machine learning and deep sequence modeling on financial time series. "
        "Chen and Guestrin (2016) demonstrated that eXtreme Gradient Boosting (XGBoost) achieves state-of-the-art predictive performance on tabular datasets by "
        "combining second-order Taylor expansion loss approximations with explicit tree complexity regularization ($L_1$ and $L_2$). In financial domains, "
        "Wong et al. (2023) confirmed that gradient boosted trees routinely outperform deep neural networks on engineered tabular indicator features due to their "
        "robustness against multicollinearity and scale variance."
    )
    add_p(
        doc,
        "In parallel, deep recurrent neural networks, specifically Long Short-Term Memory (LSTM) architectures introduced by Hochreiter and Schmidhuber (1997), "
        "have been widely applied to financial time series to model temporal sequence dependencies. Pham et al. (2024) conducted a comprehensive bibliometric and "
        "empirical survey comparing statistical models (ARIMA), machine learning (XGBoost, Random Forest), and deep learning (LSTM, GRU) across global equities. "
        "Their findings established that while LSTMs capture temporal momentum over long lookback windows, they require substantially higher hyperparameter tuning "
        "and are prone to variance during regime shifts, often underperforming regularized gradient boosted trees on tabular indicator matrices. TradeX AI incorporates "
        "both algorithms, enabling users to directly compare XGBoost and LSTM against a statistical persistence baseline."
    )

    add_h2(doc, "3.4 Critical Limitations of Existing Systems")
    add_p(
        doc,
        "A rigorous synthesis of existing commercial and academic solutions reveals five pervasive limitations:"
    )
    add_bullet(doc, " Commercial brokerages require real capital, exposing learners to catastrophic financial loss during initial practice.", "1. Unforgiving Capital Risk:")
    add_bullet(doc, " Traditional paper-trading apps (e.g. Investopedia Simulator) offer basic simulated orders but lack quantitative feature analysis or ML trend forecasting.", "2. Lack of Predictive Scaffolding:")
    add_bullet(doc, " Machine learning research codebases exist as isolated Python Jupyter notebooks, completely detached from usable user-facing web interfaces or interactive portfolios.", "3. Disconnected Research Artifacts:")
    add_bullet(doc, " General conversational AI tools hallucinate numerical price targets and lack grounding in the user's specific portfolio holdings.", "4. Ungrounded Generative AI:")
    add_bullet(doc, " Existing quantitative platforms present predicted raw prices without comparing them to a statistical Naive Baseline ($P_{t+1} = P_t$), hiding model overconfidence and regime failures.", "5. Absence of Empirical Honesty:")

    add_h2(doc, "3.5 Identified Research and Technological Gaps")
    add_p(
        doc,
        "The literature review clearly demonstrates an unaddressed technological gap: **the absence of an integrated, open-architecture platform that harmonizes "
        "live market data feeds, leakage-free machine learning pipelines, deep recurrent sequence forecasting, local privacy-preserving generative AI, and "
        "atomic paper-trading execution into a beginner-friendly educational environment.** TradeX AI is engineered specifically to close this gap."
    )

    add_h2(doc, "3.6 Comparative Analysis Table")
    add_p(
        doc,
        "Table 3.1 provides a systematic, multi-dimensional comparison contrasting TradeX AI against traditional commercial trading platforms, general-purpose "
        "cloud AI assistants, and standalone academic ML prediction scripts."
    )

    comp_headers = ["Evaluation Dimension", "Commercial Brokerage (Zerodha/Groww)", "Cloud AI Assistants (ChatGPT/Gemini)", "Academic ML Scripts (Jupyter Notebooks)", "TradeX AI (Proposed Platform)"]
    comp_rows = [
        ("Target Focus", "High-volume real-money order routing", "General-purpose text conversation", "Offline statistical model evaluation", "Experiential learning & risk-free paper trading"),
        ("Financial Capital Risk", "High (Real monetary capital required)", "None (Informational only)", "None (Historical data only)", "Zero (Virtual $100,000 demo wallet)"),
        ("Live Market Data", "Yes (Real-time exchange telemetry)", "No (Static cutoff or ungrounded web search)", "No (Static offline CSV datasets)", "Yes (Real-time Finnhub telemetry & yfinance)"),
        ("Machine Learning Models", "No (Only basic historical charts)", "No (Text generation only)", "Yes (XGBoost / LSTM in code)", "Yes (Integrated XGBoost, LSTM & Ensemble)"),
        ("Feature Engineering", "Basic client-side technical indicators", "None", "Custom notebook scripts", "Automated 30-feature technical pipeline"),
        ("Conversational AI", "None (or scripted customer support bots)", "Yes (General cloud models)", "None", "Yes (Local Qwen2.5-3B on Ollama GPU)"),
        ("Data Privacy & Cost", "Proprietary server logging", "Cloud API token billing & prompt logging", "Local execution", "Zero API cost, 100% private local execution"),
        ("Paper Trading Engine", "No (Real money accounts only)", "No", "No", "Yes (Weighted avg cost, realized/unrealized P/L)"),
        ("Baseline Benchmarking", "None", "None", "Occasionally implemented", "Yes (Strict Naive Persistence Benchmarking)"),
        ("User Experience", "Mobile & Web dashboard", "Chat window", "Command line / Notebook cells", "Responsive 12-page React + Tailwind UI")
    ]

    add_table_data(doc, comp_headers, comp_rows, [1.3, 1.4, 1.4, 1.4, 1.5], "Table 3.1: Systematic Multi-Dimensional Platform Comparison")
