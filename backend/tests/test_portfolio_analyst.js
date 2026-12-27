/**
 * TradeX AI - Comprehensive Test Suite for Personal AI Portfolio Analyst
 * Verifies:
 * 1. Multi-holding portfolio analysis with live CMP & ML predictions
 * 2. Empty portfolio handling (no fake stocks, ₹100,000 virtual cash guidance)
 * 3. Unauthenticated user safety (polite login prompt, zero data leakage)
 * 4. User data isolation (user A cannot access user B's portfolio)
 * 5. Full End-to-End inference through Express -> FastAPI -> Qwen2.5-3B
 */

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const http = require('http');
const Portfolio = require('../models/Portfolio');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { analyzeUserPortfolio } = require('../services/portfolioAnalysisService');
const { buildUserContext } = require('../services/contextBuilderService');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tradex_ai';
const JWT_SECRET = process.env.JWT_SECRET || 'tradex_super_secret_jwt_key_educational_project_2026_dev';

function postRequest(url, headers, body) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const postData = JSON.stringify(body);
    const req = http.request(
      {
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          ...headers,
        },
        timeout: 120000,
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c; });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });
    req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('======================================================================');
  console.log('   TRADEX AI: PERSONAL AI PORTFOLIO ANALYST AUTOMATED TEST SUITE     ');
  console.log('======================================================================\n');

  await mongoose.connect(MONGODB_URI);
  console.log('[TEST SETUP] Connected to MongoDB at:', MONGODB_URI);

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName} - ${details}`);
      failed++;
    }
  }

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Multi-Holding Portfolio Analysis (Real-time CMP + ML Predictions)
    // -------------------------------------------------------------------------
    console.log('\n--- 1. Testing Multi-Holding Portfolio Analysis Engine ---');

    // Create test user A
    const userA = await User.create({
      name: 'Portfolio Test Trader',
      email: `test_portfolio_trader_${Date.now()}@tradex.ai`,
      password: 'HashedTestPassword123!',
    });

    // Populate portfolio with realistic stock holdings
    const portfolioA = await Portfolio.create({
      userId: userA._id,
      virtualBalance: 65000.0,
      holdings: [
        {
          symbol: 'AAPL',
          companyName: 'Apple Inc.',
          quantity: 10,
          averageBuyPrice: 175.5,
          totalInvested: 1755.0,
        },
        {
          symbol: 'AMZN',
          companyName: 'Amazon.com Inc.',
          quantity: 8,
          averageBuyPrice: 182.0,
          totalInvested: 1456.0,
        },
        {
          symbol: 'MSFT',
          companyName: 'Microsoft Corporation',
          quantity: 5,
          averageBuyPrice: 410.0,
          totalInvested: 2050.0,
        },
      ],
    });

    const analysis = await analyzeUserPortfolio(userA._id, userA);

    assert(analysis && !analysis.overview.isEmpty, 'Portfolio flagged as active non-empty');
    assert(analysis.overview.holdingsCount === 3, 'Identified exactly 3 holdings');
    assert(analysis.overview.totalInvested === 5261.0, `Calculated exact invested capital ($5,261.00)`, `got ${analysis.overview.totalInvested}`);
    assert(typeof analysis.overview.currentMarketValue === 'number' && analysis.overview.currentMarketValue > 0, 'Computed live current market value from Finnhub CMP');
    assert(analysis.overview.totalNetWorth > analysis.overview.availableCash, 'Calculated total net worth (Cash + Current Equity)');
    assert(typeof analysis.overview.totalUnrealizedPL === 'number', 'Calculated unrealized profit/loss');
    assert(analysis.stockTableMd.includes('| Stock | Quantity | Avg Price | Current Price | P&L (₹) | Return (%) | Allocation |'), 'Stock analysis markdown table generated with standard schema');
    assert(analysis.stockTableMd.includes('AAPL') && analysis.stockTableMd.includes('AMZN') && analysis.stockTableMd.includes('MSFT'), 'Stock table contains all active holding symbols');
    assert(analysis.mlTableMd.includes('| Stock | XGBoost Direction | LSTM Direction | Hybrid Ensemble |'), 'Machine Learning comparison table generated');
    assert(Array.isArray(analysis.overview.recommendations) && analysis.overview.recommendations.length === 3, 'Generated evidence-based suggestions for every stock');

    // -------------------------------------------------------------------------
    // TEST 2: Empty Portfolio Handling (Zero Hallucination)
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Testing Empty Portfolio Handling ---');

    const userB = await User.create({
      name: 'Empty Portfolio User',
      email: `empty_user_${Date.now()}@tradex.ai`,
      password: 'HashedTestPassword123!',
    });

    const portfolioB = await Portfolio.create({
      userId: userB._id,
      virtualBalance: 100000.0,
      holdings: [],
    });

    const emptyAnalysis = await analyzeUserPortfolio(userB._id, userB);

    assert(emptyAnalysis.overview.isEmpty === true, 'Empty portfolio correctly detected');
    assert(emptyAnalysis.overview.holdingsCount === 0, 'Holdings count is 0');
    assert(emptyAnalysis.overview.availableCash === 100000.0, 'Reports accurate ₹1,00,000 available virtual cash');
    assert(emptyAnalysis.verifiedContextText.includes('Do NOT invent fake stocks or hallucinate holdings'), 'Context strictly forbids LLM hallucination');
    assert(emptyAnalysis.cards.portfolio.holdingsCount === 0, 'Portfolio summary card shows 0 assets');

    // -------------------------------------------------------------------------
    // TEST 3: Unauthenticated Query Protection & Login Guidance
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Testing Unauthenticated Request Handling ---');

    const unauthContext = await buildUserContext({
      userId: null,
      user: null,
      message: 'Analyze my portfolio and suggest investment tips',
    });

    assert(unauthContext.cards.portfolio === null, 'No portfolio card leaked for unauthenticated user');
    assert(unauthContext.verifiedContextText.includes('AUTHENTICATION REQUIRED FOR PERSONAL PORTFOLIO DATA'), 'Injected login requirement directive');
    assert(unauthContext.verifiedContextText.includes('Not currently signed in'), 'Explains user is not signed in');

    // -------------------------------------------------------------------------
    // TEST 4: Security & User Data Isolation
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Testing User Data Isolation & Authorization ---');

    const contextA = await buildUserContext({
      userId: userA._id,
      user: userA,
      message: 'Analyze my portfolio',
    });

    const contextB = await buildUserContext({
      userId: userB._id,
      user: userB,
      message: 'Analyze my portfolio',
    });

    assert(contextA.verifiedContextText.includes('AAPL') && contextA.verifiedContextText.includes('AMZN'), 'User A sees their 3 holdings');
    assert(!contextB.verifiedContextText.includes('AAPL') && contextB.verifiedContextText.includes('0 active stock positions'), 'User B never sees User A holdings (strict data isolation)');

    // -------------------------------------------------------------------------
    // TEST 5: Live End-to-End Chatbot Execution with Qwen2.5-3B
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Testing Live End-to-End Chatbot Pipeline (Express -> FastAPI -> Qwen2.5-3B) ---');

    // Generate valid JWT token for User A
    const tokenA = jwt.sign({ id: userA._id }, JWT_SECRET, { expiresIn: '1d' });

    console.log('  [QUERYING LIVE ASSISTANT]: "Analyze my portfolio and suggest investment tips"');
    const startTime = Date.now();
    const chatRes = await postRequest(
      'http://127.0.0.1:5000/api/assistant/chat',
      { Authorization: `Bearer ${tokenA}` },
      { message: 'Analyze my portfolio and suggest investment tips' }
    );
    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);

    assert(chatRes.status === 200, `Chat endpoint returned HTTP 200 (took ${elapsedSec}s)`);
    assert(chatRes.data && chatRes.data.status === 'success', 'Response status is success');
    assert(chatRes.data.cards && chatRes.data.cards.portfolio, 'Returned structured portfolio card in response');
    assert(chatRes.data.cards.portfolio.holdingsCount === 3, 'Card reports 3 active assets');

    const responseText = chatRes.data.response || '';
    console.log('\n[LIVE MODEL RESPONSE PREVIEW]:\n', responseText.slice(0, 500) + '...\n');

    assert(
      responseText.toLowerCase().includes('portfolio overview') || responseText.toLowerCase().includes('overview'),
      'Response includes Section 1: Portfolio Overview'
    );
    assert(
      responseText.includes('AAPL') || responseText.includes('Apple'),
      'Response mentions real database stock (AAPL)'
    );
    assert(
      !responseText.toLowerCase().includes('please provide your holdings') &&
      !responseText.toLowerCase().includes('tell me what stocks you have'),
      'Assistant did NOT ask user to manually enter their holdings'
    );

    // Clean up test documents
    await User.deleteMany({ _id: { $in: [userA._id, userB._id] } });
    await Portfolio.deleteMany({ userId: { $in: [userA._id, userB._id] } });
    console.log('\n[CLEANUP] Test users and portfolios removed.');

  } catch (err) {
    console.error('[UNEXPECTED ERROR IN TEST RUN]:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }

  console.log('\n======================================================================');
  console.log(`   TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('======================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();

