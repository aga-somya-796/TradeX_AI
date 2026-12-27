"""
TradeX AI Documentation - Front Matter
Cover Page, Certificate, Declaration, Acknowledgement, Abstract, Tables of Contents, Figures, Tables, Abbreviations.
"""

from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT


def build_front_matter(doc):
    # -------------------------------------------------------------
    # 1. COVER PAGE
    # -------------------------------------------------------------
    p_title_pre = doc.add_paragraph()
    p_title_pre.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title_pre.paragraph_format.space_before = Pt(36)
    p_title_pre.paragraph_format.space_after = Pt(12)
    r_rep = p_title_pre.add_run("A B.TECH PROJECT DOCUMENTATION REPORT ON")
    r_rep.font.name = "Times New Roman"
    r_rep.font.size = Pt(13)
    r_rep.bold = True
    r_rep.font.color.rgb = RGBColor(108, 117, 125)

    p_proj = doc.add_paragraph()
    p_proj.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_proj.paragraph_format.space_before = Pt(12)
    p_proj.paragraph_format.space_after = Pt(12)
    r_title = p_proj.add_run("TradeX AI\nAI-Powered Stock Market Analysis, Learning and Paper Trading Platform")
    r_title.font.name = "Times New Roman"
    r_title.font.size = Pt(22)
    r_title.bold = True
    r_title.font.color.rgb = RGBColor(24, 43, 73)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_before = Pt(18)
    p_sub.paragraph_format.space_after = Pt(24)
    r_sub = p_sub.add_run("Submitted in partial fulfillment of the requirements for the degree of\nBachelor of Technology\nin\nComputer Science & Engineering (Artificial Intelligence & Machine Learning)")
    r_sub.font.name = "Times New Roman"
    r_sub.font.size = Pt(12)
    r_sub.italic = True

    # Student & Guide Table
    p_grp = doc.add_paragraph()
    p_grp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_grp.paragraph_format.space_after = Pt(12)
    rg = p_grp.add_run("Project Group No. 03 (Academic Year 2025–2026)")
    rg.font.name = "Times New Roman"
    rg.font.size = Pt(12)
    rg.bold = True

    table = doc.add_table(rows=1, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell_left = table.cell(0, 0)
    cell_right = table.cell(0, 1)
    cell_left.width = Inches(3.2)
    cell_right.width = Inches(3.2)

    pl = cell_left.paragraphs[0]
    pl.paragraph_format.line_spacing = 1.3
    rl_h = pl.add_run("Submitted By:\n")
    rl_h.bold = True
    pl.add_run("Somya Agarwal (2500141530055)\nKhushi Kapoor (2500141530029)\nAnjali Shukla (2500141530008)\nAnanya Kasodhan (2500141530007)")

    pr = cell_right.paragraphs[0]
    pr.paragraph_format.line_spacing = 1.3
    rr_h = pr.add_run("Under the Supervision of:\n")
    rr_h.bold = True
    pr.add_run("Ms. Anubha Dhaka\nAssistant Professor\n\nSubmitted To:\n")
    rr_t = pr.add_run("Ms. Ankita Shakya\nAssistant Professor, Dept of CSE (AI & ML)")

    p_inst = doc.add_paragraph()
    p_inst.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_inst.paragraph_format.space_before = Pt(40)
    r_dept = p_inst.add_run("DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING\n(ARTIFICIAL INTELLIGENCE & MACHINE LEARNING)\n")
    r_dept.bold = True
    r_dept.font.size = Pt(13)
    r_col = p_inst.add_run("SHRI RAM MURTI SMARAK COLLEGE OF ENGINEERING & TECHNOLOGY\nBAREILLY – 243202 (U.P.), INDIA")
    r_col.bold = True
    r_col.font.size = Pt(13)
    r_col.font.color.rgb = RGBColor(24, 43, 73)

    # -------------------------------------------------------------
    # 2. CERTIFICATE PAGE
    # -------------------------------------------------------------
    doc.add_page_break()
    p_cert_title = doc.add_paragraph()
    p_cert_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cert_title.paragraph_format.space_before = Pt(18)
    p_cert_title.paragraph_format.space_after = Pt(24)
    rc = p_cert_title.add_run("CERTIFICATE OF RECOMMENDATION")
    rc.bold = True
    rc.font.size = Pt(16)
    rc.font.color.rgb = RGBColor(24, 43, 73)

    doc.add_paragraph(
        "This is to certify that the project entitled \"TradeX AI – AI-Powered Stock Market Analysis, Learning and "
        "Paper Trading Platform\" submitted by Somya Agarwal (Roll No. 2500141530055), Khushi Kapoor (Roll No. 2500141530029), "
        "Anjali Shukla (Roll No. 2500141530008), and Ananya Kasodhan (Roll No. 2500141530007) in partial fulfillment of the "
        "requirements for the award of the degree of Bachelor of Technology in Computer Science & Engineering (Artificial Intelligence "
        "& Machine Learning) of Dr. A.P.J. Abdul Kalam Technical University, Uttar Pradesh, Lucknow, is a bonafide record of the work "
        "carried out under our supervision and guidance at Shri Ram Murti Smarak College of Engineering & Technology, Bareilly during "
        "the academic session 2025–2026."
    )
    doc.add_paragraph(
        "The project demonstrates sound engineering methodology, integrating modern web development, financial market data processing, "
        "machine learning regression pipelines (XGBoost), sequence forecasting (PyTorch LSTM), hybrid ensemble modeling, and local conversational "
        "artificial intelligence (Qwen2.5-3B-Instruct via Ollama). The results and evaluations embodied in this documentation report have been "
        "verified and have not been submitted to any other Institute or University for the award of any degree or diploma."
    )

    p_sig = doc.add_paragraph()
    p_sig.paragraph_format.space_before = Pt(60)
    p_sig.paragraph_format.space_after = Pt(24)

    t_cert = doc.add_table(rows=1, cols=3)
    t_cert.alignment = WD_TABLE_ALIGNMENT.CENTER
    t_cert.cell(0, 0).paragraphs[0].add_run("_____________________\nMs. Anubha Dhaka\nProject Guide\nAssistant Professor\nDept. of CSE (AI & ML)").bold = True
    t_cert.cell(0, 1).paragraphs[0].add_run("_____________________\nMs. Ankita Shakya\nProject Coordinator\nAssistant Professor\nDept. of CSE (AI & ML)").bold = True
    t_cert.cell(0, 2).paragraphs[0].add_run("_____________________\nDr. Manvi Mishra\nHead of Department\nDept. of CSE (AI & ML)\nSRMS CET, Bareilly").bold = True

    # -------------------------------------------------------------
    # 3. DECLARATION PAGE
    # -------------------------------------------------------------
    doc.add_page_break()
    p_dec_title = doc.add_paragraph()
    p_dec_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_dec_title.paragraph_format.space_before = Pt(18)
    p_dec_title.paragraph_format.space_after = Pt(24)
    rd = p_dec_title.add_run("CANDIDATES' DECLARATION")
    rd.bold = True
    rd.font.size = Pt(16)
    rd.font.color.rgb = RGBColor(24, 43, 73)

    doc.add_paragraph(
        "We hereby declare that the work presented in this B.Tech final-year project documentation report entitled "
        "\"TradeX AI – AI-Powered Stock Market Analysis, Learning and Paper Trading Platform\" is an authentic record of our own "
        "work carried out under the supervision of Ms. Anubha Dhaka, Assistant Professor, Department of Computer Science & "
        "Engineering (Artificial Intelligence & Machine Learning), Shri Ram Murti Smarak College of Engineering & Technology, Bareilly."
    )
    doc.add_paragraph(
        "We have not submitted the embodied data, design artifacts, or text to any other university or institute for the award of "
        "any other degree or diploma. All algorithms, mathematical equations, software implementations, and experimental results "
        "discussed herein reflect verified engineering work executed on the TradeX AI codebase. Wherever external libraries, "
        "open-source packages, or academic literature have been utilized, due acknowledgement has been explicitly recorded in the references."
    )

    p_sig_dec = doc.add_paragraph()
    p_sig_dec.paragraph_format.space_before = Pt(48)
    t_dec = doc.add_table(rows=2, cols=2)
    t_dec.alignment = WD_TABLE_ALIGNMENT.CENTER
    t_dec.cell(0, 0).paragraphs[0].add_run("Signature: _______________________\nSomya Agarwal\nRoll No.: 2500141530055\nDate: _______________")
    t_dec.cell(0, 1).paragraphs[0].add_run("Signature: _______________________\nKhushi Kapoor\nRoll No.: 2500141530029\nDate: _______________")
    t_dec.cell(1, 0).paragraphs[0].add_run("\nSignature: _______________________\nAnjali Shukla\nRoll No.: 2500141530008\nDate: _______________")
    t_dec.cell(1, 1).paragraphs[0].add_run("\nSignature: _______________________\nAnanya Kasodhan\nRoll No.: 2500141530007\nDate: _______________")

    # -------------------------------------------------------------
    # 4. ACKNOWLEDGEMENT PAGE
    # -------------------------------------------------------------
    doc.add_page_break()
    p_ack_title = doc.add_paragraph()
    p_ack_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_ack_title.paragraph_format.space_before = Pt(18)
    p_ack_title.paragraph_format.space_after = Pt(24)
    ra = p_ack_title.add_run("ACKNOWLEDGEMENT")
    ra.bold = True
    ra.font.size = Pt(16)
    ra.font.color.rgb = RGBColor(24, 43, 73)

    doc.add_paragraph(
        "We would like to express our deepest and most sincere gratitude to our respected project guide, Ms. Anubha Dhaka, Assistant "
        "Professor, Department of CSE (AI & ML), for her invaluable guidance, patient mentoring, rigorous technical feedback, and "
        "continuous encouragement throughout the conceptualization, system implementation, and testing phases of TradeX AI. Her technical "
        "insights into machine learning pipelines and distributed system design were instrumental to the success of this project."
    )
    doc.add_paragraph(
        "We extend our profound thanks to Dr. Manvi Mishra, Head of the Department of Computer Science & Engineering (Artificial "
        "Intelligence & Machine Learning), for providing outstanding computational laboratory facilities, access to high-performance GPU "
        "workstations, and an intellectually vibrant environment that made advanced model experimentation possible."
    )
    doc.add_paragraph(
        "We also convey our sincere gratitude to Ms. Ankita Shakya, Assistant Professor and Project Coordinator, for her systematic review "
        "schedules, administrative coordination, and constructive advice at every project milestone."
    )
    doc.add_paragraph(
        "Our sincere thanks are also extended to all faculty members, technical laboratory assistants, and staff members of the Department "
        "of CSE (AI & ML) for their valuable suggestions and logistical support throughout the academic year. Finally, we express our heartfelt "
        "gratitude to our parents and peers whose patience, sacrifices, and unwavering moral support enabled us to successfully complete this work."
    )

    # -------------------------------------------------------------
    # 5. ABSTRACT PAGE
    # -------------------------------------------------------------
    doc.add_page_break()
    p_abs_title = doc.add_paragraph()
    p_abs_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_abs_title.paragraph_format.space_before = Pt(18)
    p_abs_title.paragraph_format.space_after = Pt(24)
    rab = p_abs_title.add_run("ABSTRACT")
    rab.bold = True
    rab.font.size = Pt(16)
    rab.font.color.rgb = RGBColor(24, 43, 73)

    doc.add_paragraph(
        "Modern stock market investment provides compelling avenues for wealth creation; however, beginner retail participants "
        "routinely face steep entry barriers due to complex financial terminology, intimidating charting interfaces, volatile price dynamics, "
        "and substantial risk of financial capital loss. Commercial brokerage applications (e.g. Zerodha, Groww, Upstox) are predominantly "
        "engineered for transactional order execution rather than structured educational onboarding or integrated artificial intelligence decision support."
    )
    doc.add_paragraph(
        "This project presents the design, architectural implementation, empirical evaluation, and deployment of TradeX AI – an end-to-end "
        "AI-powered stock market analysis, learning, and paper-trading platform. TradeX AI integrates four specialized computational tiers: "
        "(1) an interactive responsive single-page web client built with React 18, Vite, and Tailwind CSS; (2) a secure API gateway and paper-trading "
        "business logic backend constructed on Node.js, Express, and MongoDB; (3) a quantitative machine learning microservice built on FastAPI, "
        "implementing automated historical dataset collection (yfinance), 30-feature technical indicator engineering (SMA, EMA, RSI, MACD, volatility, "
        "and multi-period lags), dual-head GPU-accelerated XGBoost regression, 60-sequence PyTorch Deep LSTM modeling, and validation-optimized hybrid "
        "ensembling; and (4) a conversational financial assistant microservice powered by the locally hosted Qwen2.5-3B-Instruct large language model "
        "executed via Ollama on an NVIDIA GeForce RTX 3050 6GB Laptop GPU."
    )
    doc.add_paragraph(
        "To guarantee ethical and realistic financial education, TradeX AI implements a strict paper-trading engine that calculates dynamic weighted "
        "average purchase costs, executes atomic virtual buy/sell orders, logs comprehensive transaction histories, and tracks real-time unrealized and "
        "realized profit/loss over a $100,000 virtual balance. Furthermore, the machine learning models are trained strictly on chronological data splits "
        "(70% train, 15% validation, 15% test) with rigorous look-ahead bias prevention. Out-of-sample empirical benchmarking on AAPL daily candles demonstrates "
        "that standalone XGBoost achieves a Return RMSE of 0.015285 and directional accuracy of 53.10%, outperforming both PyTorch LSTM (RMSE 0.040301) and "
        "the Naive Persistence Baseline (RMSE 0.015363). The local conversational assistant achieves rapid, privacy-preserving inference (~1.2s to 7.8s) with "
        "strict anti-hallucination guardrails and zero external API fees. TradeX AI proves that combining microservices architecture, disciplined machine learning, "
        "and local generative models offers an accessible, safe, and academically rigorous paradigm for modern retail financial technology education."
    )

    # -------------------------------------------------------------
    # 6. TABLE OF CONTENTS / PREFATORY LISTS
    # -------------------------------------------------------------
    doc.add_page_break()
    p_toc_title = doc.add_paragraph()
    p_toc_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_toc_title.paragraph_format.space_before = Pt(18)
    p_toc_title.paragraph_format.space_after = Pt(18)
    rt = p_toc_title.add_run("TABLE OF CONTENTS")
    rt.bold = True
    rt.font.size = Pt(16)
    rt.font.color.rgb = RGBColor(24, 43, 73)

    toc_items = [
        ("Certificate of Recommendation", "ii"),
        ("Candidates' Declaration", "iii"),
        ("Acknowledgement", "iv"),
        ("Abstract", "v"),
        ("List of Figures", "viii"),
        ("List of Tables", "ix"),
        ("List of Abbreviations", "x"),
        ("CHAPTER 1: INTRODUCTION", "1"),
        ("    1.1 Introduction to TradeX AI", "1"),
        ("    1.2 Background of Online Stock Trading Platforms", "2"),
        ("    1.3 Evolution of AI in Financial Technology", "3"),
        ("    1.4 Need for Intelligent Stock Market Learning Platforms", "4"),
        ("    1.5 Motivation Behind TradeX AI", "4"),
        ("    1.6 Problem Statement", "5"),
        ("    1.7 Proposed Solution", "6"),
        ("    1.8 Project Scope", "7"),
        ("    1.9 Target Users and Stakeholders", "7"),
        ("    1.10 Main Contributions of the Project", "8"),
        ("CHAPTER 2: OBJECTIVES AND REQUIREMENT ANALYSIS", "9"),
        ("    2.1 Primary and Secondary Objectives", "9"),
        ("    2.2 Comprehensive Functional Requirements (FR-01 to FR-21)", "10"),
        ("    2.3 Non-Functional Requirements", "13"),
        ("    2.4 Verified Hardware and Software Specifications", "14"),
        ("CHAPTER 3: LITERATURE REVIEW AND EXISTING SYSTEMS", "16"),
        ("    3.1 Online Brokerage Platforms: Groww, Zerodha, Upstox", "16"),
        ("    3.2 Conversational AI Financial Assistants: ChatGPT, Gemini", "17"),
        ("    3.3 Machine Learning in Quantitative Stock Analysis", "18"),
        ("    3.4 Critical Limitations of Existing Systems", "19"),
        ("    3.5 Identified Research and Technological Gaps", "20"),
        ("    3.6 Comparative Analysis Table", "21"),
        ("CHAPTER 4: SYSTEM ARCHITECTURE AND DESIGN", "22"),
        ("    4.1 Multi-Tier Microservices Architecture Overview", "22"),
        ("    4.2 Detailed Component Responsibilities", "23"),
        ("    4.3 Data Flow Diagrams (DFD Level 0 & Level 1)", "25"),
        ("    4.4 System Process Flowcharts", "26"),
        ("    4.5 Inter-Service Network Communication Protocols", "28"),
        ("CHAPTER 5: TECHNOLOGY STACK AND SELECTION JUSTIFICATION", "29"),
        ("    5.1 Frontend Engineering: React 18, Vite, Tailwind CSS", "29"),
        ("    5.2 Backend Gateway: Node.js, Express, JWT, Helmet", "30"),
        ("    5.3 Database Architecture: MongoDB, Mongoose ODM", "31"),
        ("    5.4 Machine Learning & Deep Learning: Python, Scikit-learn, XGBoost, PyTorch", "32"),
        ("    5.5 Conversational AI Infrastructure: Ollama, Qwen2.5-3B-Instruct", "33"),
        ("CHAPTER 6: STOCK MARKET FUNDAMENTALS AND FINANCIAL TERMINOLOGY", "34"),
        ("    6.1 Equity Fundamentals and Market Microstructure", "34"),
        ("    6.2 Fundamental Analysis Ratios and Mathematical Formulations", "35"),
        ("    6.3 Technical Analysis Indicators, Oscillators, and Formulas", "37"),
        ("    6.4 Portfolio Management Terminology and Cost Accounting", "39"),
        ("CHAPTER 7: MARKET DATA INTEGRATION AND REPUTATION LAYER", "40"),
        ("    7.1 Finnhub REST API Integration for Real-Time Quotes", "40"),
        ("    7.2 Yahoo Finance (yfinance) for Multi-Year Historical OHLCV", "41"),
        ("    7.3 Server-Side Proxying and API Key Security", "42"),
        ("    7.4 Rate Limiting, Missing Candle Ingestion, and Stale Price Risks", "42"),
        ("CHAPTER 8: DATA COLLECTION, PREPROCESSING AND FEATURE ENGINEERING", "44"),
        ("    8.1 Historical OHLCV Dataset Characteristics (AAPL, AMZN, NVDA, TSLA, WMT, MCD)", "44"),
        ("    8.2 Automated Data Sanitization and MultiIndex Column Normalization", "45"),
        ("    8.3 Thirty Technical Indicator Features Mathematical Derivation", "45"),
        ("    8.4 Chronological Splitting (70% Train, 15% Validation, 15% Test)", "47"),
        ("    8.5 Prevention of Look-Ahead Bias and Data Leakage", "48"),
        ("CHAPTER 9: XGBOOST STOCK ANALYSIS AND DIRECTIONAL CLASSIFICATION", "49"),
        ("    9.1 Gradient Boosting Principles and Regularized Objective Function", "49"),
        ("    9.2 CUDA Hardware Acceleration via Histogram Tree Building", "50"),
        ("    9.3 Return-Based Close Price Reconstruction vs Direct Extrapolation", "51"),
        ("    9.4 Feature Importance Analysis on Tabular Indicator Matrices", "52"),
        ("    9.5 Empirical Model Evaluation and Naive Baseline Benchmarking", "53"),
        ("CHAPTER 10: PYTORCH DEEP LSTM SEQUENCE FORECASTING", "54"),
        ("    10.1 Recurrent Neural Networks and Vanishing Gradient Pathology", "54"),
        ("    10.2 Long Short-Term Memory Cell Gating Architecture and Equations", "55"),
        ("    10.3 Sixty-Day Sliding Window Sequence Preparation and Normalization", "56"),
        ("    10.4 Model Training Loop, Loss Minimization, and Hyperparameters", "57"),
        ("    10.5 Out-of-Sample Performance and Limitations", "58"),
        ("CHAPTER 11: HYBRID ENSEMBLE AND MODEL COMPARISON", "59"),
        ("    11.1 Rationale for Model Blending and Diversification", "59"),
        ("    11.2 Validation MSE Minimization and Constraint Optimization", "59"),
        ("    11.3 Weight Persistence and Cold-Start Inference Loading", "60"),
        ("    11.4 Comparative Performance Benchmarking against Naive Baseline", "61"),
        ("    11.5 Scientific Discussion on Ensemble Degradation on Recent Regimes", "62"),
        ("CHAPTER 12: CONVERSATIONAL AI ASSISTANT – QWEN2.5-3B-INSTRUCT", "63"),
        ("    12.1 Foundations of Generative Pretrained Transformers", "63"),
        ("    12.2 Qwen2.5-3B-Instruct Model Architecture and 4-Bit Quantization", "64"),
        ("    12.3 Ollama Local Execution on RTX 3050 6GB GPU", "65"),
        ("    12.4 Anti-Hallucination System Prompt and Financial Boundary Enforcement", "66"),
        ("    12.5 Resilient Standby Fallback Architecture and Error Isolation", "67"),
        ("CHAPTER 13: DATABASE DESIGN AND PAPER TRADING ENGINE", "68"),
        ("    13.1 MongoDB Data Schemas: Users, Portfolios, Holdings, Transactions", "68"),
        ("    13.2 Mathematical Modeling of Virtual Capital and Weighted Average Cost Basis", "70"),
        ("    13.3 Realized and Unrealized Profit/Loss Computation Engines", "71"),
        ("    13.4 Atomic Order Execution, Duplicate Prevention, and Idempotency", "72"),
        ("CHAPTER 14: FRONTEND DESIGN AND USER EXPERIENCE", "73"),
        ("    14.1 Financial UI Design Philosophy and Visual Hierarchy", "73"),
        ("    14.2 Systematic Breakdown of 12 Major React View Pages", "74"),
        ("    14.3 State Management, Asynchronous Polling, and Toast Notifications", "76"),
        ("CHAPTER 15: API DESIGN AND SERVICE COMMUNICATION SPECIFICATION", "77"),
        ("    15.1 Complete Inter-Service REST API Catalog", "77"),
        ("    15.2 Request Payloads, Response Schemas, and HTTP Status Codes", "78"),
        ("CHAPTER 16: SECURITY, CONFIGURATION, AND INTEGRITY", "80"),
        ("    16.1 Password Hashing, Salting, and Cryptographic Practices", "80"),
        ("    16.2 JWT Tokens in Secure HTTP-Only SameSite Cookies", "80"),
        ("    16.3 Dynamic Multi-Origin CORS Whitelisting (127.0.0.1 vs Localhost)", "81"),
        ("    16.4 Environment Variables, Secrets Segregation, and API Key Cloaking", "82"),
        ("CHAPTER 17: TESTING, VERIFICATION, AND EMPIRICAL VALIDATION", "83"),
        ("    17.1 Test Strategy: Unit, Integration, Model Evaluation, and E2E Tests", "83"),
        ("    17.2 Systematic Test Case Tables and Empirical Execution Results (16 Verified Suites)", "84"),
        ("CHAPTER 18: DEVELOPMENT CHALLENGES AND ARCHITECTURAL SOLUTIONS", "86"),
        ("    18.1 Challenge 1: Cross-Origin Resource Sharing (CORS) Origin Mismatches", "86"),
        ("    18.2 Challenge 2: Spurious Direct Close Price Predictions vs Return-Based Scaling", "87"),
        ("    18.3 Challenge 3: Ensemble Weight Test-Set Leakage and Silent 50/50 Defaults", "88"),
        ("    18.4 Challenge 4: Multi-Process Windows Sandbox Network Socket Restrictions", "89"),
        ("    18.5 Challenge 5: Static Mock Responses in Conversational UI", "90"),
        ("CHAPTER 19: END-TO-END APPLICATION WORKFLOW", "91"),
        ("    19.1 Complete User Journey: Registration to Virtual P&L Realization", "91"),
        ("    19.2 Complete Data Lifecycle: Raw Ingestion to In-Context Conversational Explanation", "92"),
        ("CHAPTER 20: RESULTS, SYSTEM LIMITATIONS, AND FUTURE WORK", "93"),
        ("    20.1 Quantitative Results Summary Across Six Evaluated Equities", "93"),
        ("    20.2 Explicit System and Financial Limitations", "94"),
        ("    20.3 Future Engineering Roadmap: Sentiment, PEFT, WebSocket Streaming", "95"),
        ("CHAPTER 21: CONCLUSION", "96"),
        ("CHAPTER 22: REFERENCES AND BIBLIOGRAPHY (IEEE FORMAT)", "97"),
        ("APPENDIX A: COMPLETE PROJECT FOLDER STRUCTURE AND FILE ROLES", "99"),
        ("APPENDIX B: COMPLETE WINDOWS INSTALLATION AND EXECUTION GUIDE", "102"),
        ("APPENDIX C: COMPREHENSIVE STOCK MARKET AND AI/ML GLOSSARY (65+ TERMS)", "105"),
        ("APPENDIX D: ACADEMIC VIVA VOCE EXAMINATION QUESTIONS AND ANSWERS (45+ Q&A)", "110"),
    ]

    p_toc_note = doc.add_paragraph()
    p_toc_note.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_toc_note.paragraph_format.line_spacing = 1.2
    p_toc_note.paragraph_format.space_after = Pt(8)
    r_tn = p_toc_note.add_run("The following table delineates the chapter organization, structural subdivisions, and prefatory sections of this academic project documentation report.")
    r_tn.font.name = "Times New Roman"
    r_tn.font.size = Pt(10.5)
    r_tn.italic = True

    t_toc = doc.add_table(rows=len(toc_items) + 1, cols=2)
    t_toc.alignment = WD_TABLE_ALIGNMENT.CENTER
    t_toc.cell(0, 0).paragraphs[0].add_run("Section / Chapter Title").bold = True
    t_toc.cell(0, 1).paragraphs[0].add_run("Page").bold = True
    t_toc.cell(0, 0).width = Inches(5.5)
    t_toc.cell(0, 1).width = Inches(0.9)

    for idx, (title, page) in enumerate(toc_items, start=1):
        cell_t = t_toc.cell(idx, 0)
        cell_p = t_toc.cell(idx, 1)
        pt = cell_t.paragraphs[0]
        pt.paragraph_format.line_spacing = 1.15
        pt.paragraph_format.space_after = Pt(1)
        pp = cell_p.paragraphs[0]
        pp.paragraph_format.line_spacing = 1.15
        pp.paragraph_format.space_after = Pt(1)
        pp.alignment = WD_ALIGN_PARAGRAPH.RIGHT

        rt_item = pt.add_run(title)
        rt_item.font.name = "Times New Roman"
        rt_item.font.size = Pt(10)
        if title.startswith("CHAPTER") or title.startswith("APPENDIX"):
            rt_item.bold = True

        rp_item = pp.add_run(page)
        rp_item.font.name = "Times New Roman"
        rp_item.font.size = Pt(10)
        if title.startswith("CHAPTER") or title.startswith("APPENDIX"):
            rp_item.bold = True

    # -------------------------------------------------------------
    # 7. LIST OF ABBREVIATIONS
    # -------------------------------------------------------------
    doc.add_page_break()
    p_abbr_title = doc.add_paragraph()
    p_abbr_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_abbr_title.paragraph_format.space_before = Pt(18)
    p_abbr_title.paragraph_format.space_after = Pt(18)
    rabbr = p_abbr_title.add_run("LIST OF ABBREVIATIONS")
    rabbr.bold = True
    rabbr.font.size = Pt(16)
    rabbr.font.color.rgb = RGBColor(24, 43, 73)

    abbreviations = [
        ("AI", "Artificial Intelligence"),
        ("API", "Application Programming Interface"),
        ("BSON", "Binary JavaScript Object Notation"),
        ("BSE", "Bombay Stock Exchange"),
        ("CORS", "Cross-Origin Resource Sharing"),
        ("CUDA", "Compute Unified Device Architecture"),
        ("DFD", "Data Flow Diagram"),
        ("EMA", "Exponential Moving Average"),
        ("EPS", "Earnings Per Share"),
        ("FIFO", "First-In, First-Out"),
        ("GGUF", "GPT-Generated Unified Format"),
        ("GPU", "Graphics Processing Unit"),
        ("HMR", "Hot Module Replacement"),
        ("HTML", "HyperText Markup Language"),
        ("HTTP", "HyperText Transfer Protocol"),
        ("IPO", "Initial Public Offering"),
        ("JSON", "JavaScript Object Notation"),
        ("JWT", "JSON Web Token"),
        ("LLM", "Large Language Model"),
        ("LORA", "Low-Rank Adaptation"),
        ("LSTM", "Long Short-Term Memory"),
        ("MACD", "Moving Average Convergence Divergence"),
        ("MAE", "Mean Absolute Error"),
        ("ML", "Machine Learning"),
        ("MSE", "Mean Squared Error"),
        ("NASDAQ", "National Association of Securities Dealers Automated Quotations"),
        ("NLP", "Natural Language Processing"),
        ("NSE", "National Stock Exchange of India"),
        ("NYSE", "New York Stock Exchange"),
        ("ODM", "Object Document Mapper"),
        ("OHLCV", "Open, High, Low, Close, Volume"),
        ("P/E", "Price-to-Earnings Ratio"),
        ("PEFT", "Parameter-Efficient Fine-Tuning"),
        ("P/L", "Profit and Loss"),
        ("REST", "Representational State Transfer"),
        ("RMSE", "Root Mean Squared Error"),
        ("RNN", "Recurrent Neural Network"),
        ("ROC", "Rate of Change"),
        ("RSI", "Relative Strength Index"),
        ("SEC", "Securities and Exchange Commission"),
        ("SMA", "Simple Moving Average"),
        ("UI/UX", "User Interface / User Experience"),
        ("VRAM", "Video Random Access Memory"),
        ("WAC", "Weighted Average Cost"),
        ("XGBoost", "eXtreme Gradient Boosting"),
        ("XSS", "Cross-Site Scripting"),
    ]

    t_abbr = doc.add_table(rows=len(abbreviations) + 1, cols=2)
    t_abbr.alignment = WD_TABLE_ALIGNMENT.CENTER
    t_abbr.cell(0, 0).paragraphs[0].add_run("Abbreviation").bold = True
    t_abbr.cell(0, 1).paragraphs[0].add_run("Full Expansion / Meaning").bold = True
    t_abbr.cell(0, 0).width = Inches(1.8)
    t_abbr.cell(0, 1).width = Inches(4.6)

    for idx, (abbr, full) in enumerate(abbreviations, start=1):
        cell_a = t_abbr.cell(idx, 0)
        cell_f = t_abbr.cell(idx, 1)
        pa = cell_a.paragraphs[0]
        pa.paragraph_format.line_spacing = 1.15
        pa.paragraph_format.space_after = Pt(1)
        ra = pa.add_run(abbr)
        ra.font.name = "Times New Roman"
        ra.font.size = Pt(9.5)
        ra.bold = True

        pf = cell_f.paragraphs[0]
        pf.paragraph_format.line_spacing = 1.15
        pf.paragraph_format.space_after = Pt(1)
        rf = pf.add_run(full)
        rf.font.name = "Times New Roman"
        rf.font.size = Pt(9.5)

