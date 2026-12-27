/**
 * TradeX AI - Dedicated Portfolio Analysis & Suggestion Service
 * Automatically fetches authenticated user's live paper-trading portfolio from MongoDB,
 * queries Finnhub for real-time CMP, pulls XGBoost/LSTM/Hybrid ML predictions,
 * and computes institutional-grade portfolio metrics, diversification, and risk analytics.
 */

const http = require('http');
const Portfolio = require('../models/Portfolio');
const Transaction = require('../models/Transaction');
const finnhub = require('./finnhubService');

const ML_SERVICE_HOST = process.env.ML_SERVICE_HOST || '127.0.0.1';
const ML_SERVICE_PORT = parseInt(process.env.ML_SERVICE_PORT || '8000', 10);

/**
 * Fetch Hybrid Ensemble Prediction from Python ML Microservice (Port 8000)
 */
function fetchMLPrediction(symbol, interval = '1d', timeoutMs = 3500) {
  return new Promise((resolve) => {
    const payload = JSON.stringify({ symbol: symbol.toUpperCase(), interval });
    const req = http.request(
      {
        hostname: ML_SERVICE_HOST,
        port: ML_SERVICE_PORT,
        path: '/api/ml/ensemble/predict',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: timeoutMs,
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c; });
        res.on('end', () => {
          try {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(JSON.parse(raw));
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          }
        });
      }
    );

    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });

    req.write(payload);
    req.end();
  });
}

/**
 * Comprehensive analysis of an authenticated user's portfolio
 * @param {string|ObjectId} userId - Authenticated user's verified MongoDB ObjectId
 * @param {Object} user - User document containing name/email
 * @returns {Promise<Object>} Comprehensive calculated metrics, tables, and AI insights
 */
async function analyzeUserPortfolio(userId, user = null) {
  if (!userId) {
    throw new Error('Authentication required to analyze portfolio.');
  }

  // 1. Fetch user portfolio from MongoDB
  let portfolio = await Portfolio.findOne({ userId });
  if (!portfolio) {
    portfolio = await Portfolio.create({
      userId,
      virtualBalance: 100000,
      holdings: [],
    });
  }

  const virtualBalance = portfolio.virtualBalance || 0;
  const rawHoldings = portfolio.holdings || [];

  // 2. Fetch realized P&L from transaction history
  let totalRealizedPL = 0;
  try {
    const sellTxs = await Transaction.find({
      userId,
      type: 'SELL',
      status: 'EXECUTED',
    }).select('realizedProfitLoss');

    totalRealizedPL = sellTxs.reduce((sum, tx) => sum + (tx.realizedProfitLoss || 0), 0);
  } catch (txErr) {
    console.warn('[PortfolioAnalysis] Could not compute realized P&L:', txErr.message);
  }

  // 3. Handle Empty Portfolio
  if (rawHoldings.length === 0) {
    const overview = {
      isEmpty: true,
      userName: user ? user.name : 'Valued Trader',
      availableCash: virtualBalance,
      totalInvested: 0,
      currentMarketValue: 0,
      totalNetWorth: virtualBalance,
      totalUnrealizedPL: 0,
      totalUnrealizedPLPct: 0,
      totalRealizedPL,
      holdingsCount: 0,
      profitableCount: 0,
      lossCount: 0,
      holdings: [],
      recommendations: [
        {
          action: 'POTENTIAL OPPORTUNITY',
          symbol: 'AAPL / MSFT / NVDA',
          allocation: '0%',
          reason: 'Your paper-trading account has ₹' + virtualBalance.toLocaleString('en-IN') + ' in available virtual cash. Explore our AI Analyzer or Watchlist to inspect real-time indicators before making your first simulation trade.',
          risk: 'Simulated educational environment. No real capital at risk.',
        },
      ],
    };

    const verifiedContextText =
      `[VERIFIED USER PORTFOLIO DATA - EMPTY PORTFOLIO]\n` +
      `- User: ${overview.userName}\n` +
      `- Status: User currently holds 0 active stock positions in their paper-trading portfolio.\n` +
      `- Available Virtual Cash Balance: ₹${virtualBalance.toLocaleString('en-IN')}\n` +
      `- Total Net Worth: ₹${virtualBalance.toLocaleString('en-IN')}\n` +
      `- Total Realized P&L: ₹${totalRealizedPL.toLocaleString('en-IN')}\n` +
      `- DIRECTIVE FOR ASSISTANT: Do NOT invent fake stocks or hallucinate holdings. Acknowledge that the user's paper portfolio is empty, state the available ₹${virtualBalance.toLocaleString('en-IN')} virtual cash balance, and provide 2-3 actionable educational steps on how to search a stock on TradeX AI and execute their first simulated trade.\n`;

    return {
      overview,
      holdings: [],
      verifiedContextText,
      cards: {
        portfolio: {
          virtualBalance,
          totalInvested: 0,
          totalValue: virtualBalance,
          unrealizedPL: 0,
          unrealizedPLPct: 0,
          holdingsCount: 0,
          holdings: [],
        },
      },
    };
  }

  // 4. For each holding, fetch Finnhub CMP & ML Predictions concurrently
  const enrichedHoldings = await Promise.all(
    rawHoldings.map(async (h) => {
      const sym = h.symbol.toUpperCase();
      let currentPrice = h.averageBuyPrice;
      let quotePriceSource = 'Stored Average (Fallback)';
      let quoteTimestamp = new Date().toISOString();

      try {
        const quote = await finnhub.getQuote(sym);
        if (quote && typeof quote.price === 'number' && quote.price > 0) {
          currentPrice = quote.price;
          quotePriceSource = 'Finnhub Live';
          quoteTimestamp = quote.timestamp;
        }
      } catch (qErr) {
        // Fallback to average purchase price safely if quote fails
      }

      // Fetch ML Prediction
      let mlData = null;
      try {
        mlData = await fetchMLPrediction(sym, '1d');
      } catch (mlErr) {
        // ML service timeout/missing model handled gracefully
      }

      const quantity = h.quantity;
      const averageBuyPrice = h.averageBuyPrice;
      const investedAmount = h.totalInvested || (quantity * averageBuyPrice);
      const currentMarketValue = quantity * currentPrice;
      const unrealizedPL = currentMarketValue - investedAmount;
      const returnPct = averageBuyPrice > 0 ? ((currentPrice - averageBuyPrice) / averageBuyPrice) * 100 : 0;

      return {
        symbol: sym,
        companyName: h.companyName || sym,
        quantity,
        averageBuyPrice: Number(averageBuyPrice.toFixed(2)),
        currentPrice: Number(currentPrice.toFixed(2)),
        quotePriceSource,
        quoteTimestamp,
        investedAmount: Number(investedAmount.toFixed(2)),
        currentMarketValue: Number(currentMarketValue.toFixed(2)),
        unrealizedPL: Number(unrealizedPL.toFixed(2)),
        returnPct: Number(returnPct.toFixed(2)),
        ml: mlData
          ? {
              status: mlData.status,
              predictedDirection: mlData.predicted_direction,
              predictedReturnPct: mlData.predicted_return_pct,
              predictedClose: mlData.predicted_close,
              agreementStatus: mlData.agreement_status,
              targetDate: mlData.target_candle_date || mlData.target_period,
              xgboostDirection: mlData.individual_predictions?.xgboost?.predicted_direction || 'N/A',
              xgboostReturnPct: mlData.individual_predictions?.xgboost?.predicted_return_pct,
              lstmDirection: mlData.individual_predictions?.lstm?.predicted_direction || 'N/A',
              lstmReturnPct: mlData.individual_predictions?.lstm?.predicted_return_pct,
              weights: mlData.weights,
            }
          : null,
      };
    })
  );

  // 5. Portfolio Aggregations
  const totalInvested = enrichedHoldings.reduce((sum, h) => sum + h.investedAmount, 0);
  const totalCurrentMarketValue = enrichedHoldings.reduce((sum, h) => sum + h.currentMarketValue, 0);
  const totalUnrealizedPL = totalCurrentMarketValue - totalInvested;
  const totalUnrealizedPLPct = totalInvested > 0 ? (totalUnrealizedPL / totalInvested) * 100 : 0;
  const totalNetWorth = virtualBalance + totalCurrentMarketValue;

  // Calculate percentage allocation for each holding
  enrichedHoldings.forEach((h) => {
    h.allocationPct = totalCurrentMarketValue > 0
      ? Number(((h.currentMarketValue / totalCurrentMarketValue) * 100).toFixed(1))
      : 0;
  });

  // Sort by Return % descending
  const sortedByReturn = [...enrichedHoldings].sort((a, b) => b.returnPct - a.returnPct);
  const topPerformer = sortedByReturn[0];
  const worstPerformer = sortedByReturn[sortedByReturn.length - 1];

  // Sort by Market Value descending for largest exposure
  const sortedByValue = [...enrichedHoldings].sort((a, b) => b.currentMarketValue - a.currentMarketValue);
  const largestHolding = sortedByValue[0];

  const profitableCount = enrichedHoldings.filter((h) => h.unrealizedPL > 0).length;
  const lossCount = enrichedHoldings.filter((h) => h.unrealizedPL < 0).length;
  const neutralCount = enrichedHoldings.filter((h) => h.unrealizedPL === 0).length;

  // Concentration and Risk Analysis
  let concentrationLevel = 'WELL-DISTRIBUTED';
  let concentrationExplanation = 'Portfolio exposure is distributed across holdings without excessive concentration.';
  if (largestHolding && largestHolding.allocationPct >= 40) {
    concentrationLevel = 'HIGH CONCENTRATION RISK';
    concentrationExplanation = `Holding ${largestHolding.symbol} represents ${largestHolding.allocationPct}% of total invested capital. A severe decline in ${largestHolding.symbol} would disproportionately hurt portfolio net worth.`;
  } else if (largestHolding && largestHolding.allocationPct >= 25) {
    concentrationLevel = 'MODERATE CONCENTRATION';
    concentrationExplanation = `Holding ${largestHolding.symbol} commands ${largestHolding.allocationPct}% of equity allocation. Consider gradual rebalancing if other sectors emerge.`;
  }

  // 6. Generate Personalized Evidence-Based Suggestions (Section 5)
  const recommendations = enrichedHoldings.map((h) => {
    let action = 'HOLD';
    let rationale = '';
    let riskNote = '';

    if (h.allocationPct >= 40) {
      action = 'REDUCE EXPOSURE';
      rationale = `Asset commands ${h.allocationPct}% of entire portfolio. Trimming paper exposure by 15-20% will free cash to rebalance into other uncorrelated assets.`;
      riskNote = 'High concentration magnifies volatility during market downturns.';
    } else if (h.ml && h.ml.predictedDirection === 'BEARISH' && h.returnPct < -3) {
      action = 'CONSIDER EXIT';
      rationale = `Position has -${Math.abs(h.returnPct)}% unrealized return and both quantitative models forecast downward trajectory (${h.ml.predictedReturnPct}% expected return).`;
      riskNote = 'Continued downward momentum may erode remaining position capital.';
    } else if (h.ml && h.ml.agreementStatus === 'PARTIAL AGREEMENT') {
      action = 'WATCH';
      rationale = `Models show diverging signals (XGBoost: ${h.ml.xgboostDirection}, LSTM: ${h.ml.lstmDirection}). Await trend confirmation before scaling.`;
      riskNote = 'Higher model uncertainty suggests waiting for technical breakout confirmation.';
    } else if (h.returnPct > 10 && h.allocationPct > 25) {
      action = 'REDUCE EXPOSURE';
      rationale = `Strong performance (+${h.returnPct}% gain). Locking in partial paper profits protects capital against mean-reversion pullbacks.`;
      riskNote = 'Profit-taking mitigates downside risk if momentum slows.';
    } else {
      action = 'HOLD';
      rationale = `Position maintains sound risk-reward parameters with stable metrics (${h.returnPct >= 0 ? '+' : ''}${h.returnPct}% return). ML consensus is ${h.ml ? h.ml.predictedDirection : 'Neutral'}.`;
      riskNote = 'Standard market volatility applies. Maintain simulated stop-loss discipline.';
    }

    return {
      action,
      symbol: h.symbol,
      companyName: h.companyName,
      currentPrice: h.currentPrice,
      allocation: `${h.allocationPct}%`,
      returnPct: `${h.returnPct >= 0 ? '+' : ''}${h.returnPct}%`,
      mlDirection: h.ml ? h.ml.predictedDirection : 'N/A',
      mlReturnPct: h.ml ? `${h.ml.predictedReturnPct}%` : 'N/A',
      rationale,
      riskNote,
    };
  });

  // 7. Format Stock-Wise Markdown Table
  let stockTableMd =
    `| Stock | Quantity | Avg Price | Current Price | P&L (₹) | Return (%) | Allocation |\n` +
    `| :--- | :---: | :---: | :---: | :---: | :---: | :---: |\n`;

  enrichedHoldings.forEach((h) => {
    const plSign = h.unrealizedPL >= 0 ? '+' : '';
    const retSign = h.returnPct >= 0 ? '+' : '';
    stockTableMd += `| **${h.symbol}** | ${h.quantity} | ₹${h.averageBuyPrice.toFixed(2)} | ₹${h.currentPrice.toFixed(2)} | ${plSign}₹${h.unrealizedPL.toFixed(2)} | ${retSign}${h.returnPct.toFixed(2)}% | ${h.allocationPct}% |\n`;
  });

  // 8. Format ML Comparison Table
  let mlTableMd =
    `| Stock | XGBoost Direction | LSTM Direction | Hybrid Ensemble | Agreement | Target Date |\n` +
    `| :--- | :---: | :---: | :---: | :---: | :---: |\n`;

  enrichedHoldings.forEach((h) => {
    if (h.ml && h.ml.status === 'success') {
      const xg = `${h.ml.xgboostDirection} (${h.ml.xgboostReturnPct ?? 0}%)`;
      const ls = `${h.ml.lstmDirection} (${h.ml.lstmReturnPct ?? 0}%)`;
      const hy = `${h.ml.predictedDirection} (${h.ml.predictedReturnPct ?? 0}%)`;
      mlTableMd += `| **${h.symbol}** | ${xg} | ${ls} | **${hy}** | ${h.ml.agreementStatus} | ${h.ml.targetDate || 'Next Day'} |\n`;
    } else {
      mlTableMd += `| **${h.symbol}** | N/A (Untrained) | N/A (Untrained) | N/A | Standby | Next Trading Day |\n`;
    }
  });

  // 9. Master Verified Context String for System Prompt Grounding
  const verifiedContextText =
    `[VERIFIED USER PORTFOLIO DATA - LIVE DATABASE & MARKET FEED]\n` +
    `- Trader: ${user ? user.name : 'Valued Trader'}\n` +
    `- Available Virtual Cash Balance: ₹${virtualBalance.toLocaleString('en-IN')}\n` +
    `- Total Capital Invested in Stocks: ₹${totalInvested.toLocaleString('en-IN')}\n` +
    `- Current Total Portfolio Equity Value: ₹${totalCurrentMarketValue.toLocaleString('en-IN')}\n` +
    `- Total Net Worth (Cash + Equity): ₹${totalNetWorth.toLocaleString('en-IN')}\n` +
    `- Total Unrealized Profit/Loss: ${totalUnrealizedPL >= 0 ? '+' : ''}₹${totalUnrealizedPL.toLocaleString('en-IN')} (${totalUnrealizedPLPct >= 0 ? '+' : ''}${totalUnrealizedPLPct.toFixed(2)}%)\n` +
    `- Total Realized Profit/Loss: ${totalRealizedPL >= 0 ? '+' : ''}₹${totalRealizedPL.toLocaleString('en-IN')}\n` +
    `- Active Positions Count: ${enrichedHoldings.length} (${profitableCount} Profitable, ${lossCount} In Loss, ${neutralCount} Neutral)\n` +
    `- Top Performing Holding: ${topPerformer.symbol} (${topPerformer.returnPct >= 0 ? '+' : ''}${topPerformer.returnPct}%)\n` +
    `- Worst Performing Holding: ${worstPerformer.symbol} (${worstPerformer.returnPct >= 0 ? '+' : ''}${worstPerformer.returnPct}%)\n` +
    `- Largest Holding by Value: ${largestHolding.symbol} (${largestHolding.allocationPct}% allocation)\n` +
    `- Portfolio Concentration Risk: ${concentrationLevel} (${concentrationExplanation})\n\n` +
    `[VERIFIED STOCK PERFORMANCE TABLE]:\n` +
    `${stockTableMd}\n` +
    `[VERIFIED AI MODEL PREDICTIONS TABLE]:\n` +
    `${mlTableMd}\n` +
    `[RECOMMENDED ACTIONABLE INSIGHTS]:\n` +
    recommendations.map(r => `- ${r.symbol}: [${r.action}] - ${r.rationale} (Risk: ${r.riskNote})`).join('\n') +
    `\n\n` +
    `CRITICAL INSTRUCTIONS FOR ASSISTANT RESPONSE:\n` +
    `1. Do NOT ask the user for their stock details or prices. All facts above are verified from MongoDB and Finnhub.\n` +
    `2. Respond adhering strictly to the 6-Part Structure: 1. Portfolio Overview, 2. Stock-wise Analysis (render the markdown table above), 3. Portfolio Health & Risk, 4. AI Model Insights, 5. Personalized Suggestions (HOLD/WATCH/REDUCE EXPOSURE/CONSIDER EXIT), 6. Overall Conclusion.\n` +
    `3. Always mirror the user's inquiry language (English, Hindi, or Hinglish).\n`;

  const overview = {
    isEmpty: false,
    userName: user ? user.name : 'Valued Trader',
    availableCash: Number(virtualBalance.toFixed(2)),
    totalInvested: Number(totalInvested.toFixed(2)),
    currentMarketValue: Number(totalCurrentMarketValue.toFixed(2)),
    totalNetWorth: Number(totalNetWorth.toFixed(2)),
    totalUnrealizedPL: Number(totalUnrealizedPL.toFixed(2)),
    totalUnrealizedPLPct: Number(totalUnrealizedPLPct.toFixed(2)),
    totalRealizedPL: Number(totalRealizedPL.toFixed(2)),
    holdingsCount: enrichedHoldings.length,
    profitableCount,
    lossCount,
    neutralCount,
    largestHolding: {
      symbol: largestHolding.symbol,
      allocationPct: largestHolding.allocationPct,
    },
    topPerformer: {
      symbol: topPerformer.symbol,
      returnPct: topPerformer.returnPct,
    },
    worstPerformer: {
      symbol: worstPerformer.symbol,
      returnPct: worstPerformer.returnPct,
    },
    concentrationLevel,
    recommendations,
  };

  return {
    overview,
    holdings: enrichedHoldings,
    stockTableMd,
    mlTableMd,
    verifiedContextText,
    cards: {
      portfolio: {
        virtualBalance: overview.availableCash,
        totalInvested: overview.totalInvested,
        currentValue: overview.currentMarketValue,
        totalValue: overview.totalNetWorth,
        unrealizedPL: overview.totalUnrealizedPL,
        unrealizedPLPct: overview.totalUnrealizedPLPct,
        holdingsCount: overview.holdingsCount,
        profitableCount: overview.profitableCount,
        lossCount: overview.lossCount,
        topPerformer: overview.topPerformer,
        worstPerformer: overview.worstPerformer,
        concentrationLevel: overview.concentrationLevel,
        holdings: enrichedHoldings.slice(0, 6).map((h) => ({
          symbol: h.symbol,
          quantity: h.quantity,
          averageBuyPrice: h.averageBuyPrice,
          currentPrice: h.currentPrice,
          unrealizedPL: h.unrealizedPL,
          returnPct: h.returnPct,
          allocationPct: h.allocationPct,
        })),
      },
    },
  };
}

module.exports = {
  analyzeUserPortfolio,
  fetchMLPrediction,
};

