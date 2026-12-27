/**
 * Finnhub API Service (Backend)
 * All Finnhub calls are routed through the backend to keep the API key secure.
 * Never expose FINNHUB_API_KEY to the React frontend.
 */

const https = require('https');
const { LRUCache } = require('./lruCache');

const BASE_URL = 'finnhub.io';
const API_KEY = process.env.FINNHUB_API_KEY || '';
const TIMEOUT_MS = 8000;

// Simple TTL-based in-memory cache
const cache = new LRUCache(200);

// TTL configuration per endpoint type (ms)
const TTL = {
  quote: 30_000,       // 30 s – live price
  search: 300_000,     // 5 min
  profile: 600_000,    // 10 min
  news: 120_000,       // 2 min
  metrics: 600_000,    // 10 min
  peers: 600_000,
  recommendations: 600_000,
  earnings: 600_000,
  status: 60_000,
};

/**
 * Promisified HTTPS GET against Finnhub REST API.
 * Returns parsed JSON or throws an enriched error.
 */
function finnhubGet(path, cacheKey, ttl) {
  // Return cached value if still fresh
  const cached = cache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  if (!API_KEY) {
    return Promise.reject(
      Object.assign(new Error('Finnhub API key is not configured. Add FINNHUB_API_KEY to backend .env'), {
        statusCode: 503,
        code: 'API_KEY_MISSING',
      })
    );
  }

  return new Promise((resolve, reject) => {
    const options = {
      hostname: BASE_URL,
      path: `/api/v1${path}&token=${API_KEY}`,
      method: 'GET',
      headers: { 'X-Finnhub-Token': API_KEY },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode === 403) {
          return reject(
            Object.assign(new Error('Data is not available with the current Finnhub API plan.'), {
              statusCode: 403, code: 'PLAN_RESTRICTED',
            })
          );
        }
        if (res.statusCode === 429) {
          return reject(
            Object.assign(new Error('Finnhub API rate limit exceeded. Please wait a moment.'), {
              statusCode: 429, code: 'RATE_LIMITED',
            })
          );
        }
        if (res.statusCode === 401) {
          return reject(
            Object.assign(new Error('Invalid Finnhub API key.'), {
              statusCode: 401, code: 'INVALID_API_KEY',
            })
          );
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(
            Object.assign(new Error(`Finnhub returned HTTP ${res.statusCode}.`), {
              statusCode: res.statusCode, code: 'FINNHUB_HTTP_ERROR',
            })
          );
        }
        try {
          const json = JSON.parse(data);
          // Cache the successful result
          cache.set(cacheKey, json, ttl);
          resolve(json);
        } catch {
          reject(Object.assign(new Error('Invalid JSON response from Finnhub.'), { statusCode: 502 }));
        }
      });
    });

    req.setTimeout(TIMEOUT_MS, () => {
      req.destroy();
      reject(
        Object.assign(new Error('Finnhub request timed out.'), {
          statusCode: 504, code: 'TIMEOUT',
        })
      );
    });

    req.on('error', (e) => {
      reject(
        Object.assign(new Error(`Network error reaching Finnhub: ${e.message}`), {
          statusCode: 503, code: 'NETWORK_ERROR',
        })
      );
    });

    req.end();
  });
}

// ──────────────────────────────────────────────
// Public service methods
// ──────────────────────────────────────────────

/**
 * Search for stock symbols matching query string.
 */
async function searchSymbol(query) {
  if (!query || query.trim().length < 1) throw Object.assign(new Error('Search query is required.'), { statusCode: 400 });
  const q = encodeURIComponent(query.trim());
  const data = await finnhubGet(`/search?q=${q}`, `search:${q}`, TTL.search);
  return (data.result || []).filter((r) => r.type === 'Common Stock').slice(0, 20);
}

/**
 * Get real-time quote for a symbol.
 */
async function getQuote(symbol) {
  const s = symbol.trim().toUpperCase();
  const data = await finnhubGet(`/quote?symbol=${s}`, `quote:${s}`, TTL.quote);

  // Finnhub returns c=0 for unknown symbols
  if (!data || (data.c === 0 && data.h === 0)) {
    throw Object.assign(
      new Error(`No quote data found for symbol '${s}'. Verify the symbol is a valid US stock.`),
      { statusCode: 404, code: 'SYMBOL_NOT_FOUND' }
    );
  }

  return {
    symbol: s,
    price: data.c,         // Current price
    open: data.o,          // Open
    high: data.h,          // High
    low: data.l,           // Low
    prevClose: data.pc,    // Previous close
    change: +(data.c - data.pc).toFixed(2),
    pctChange: +(((data.c - data.pc) / data.pc) * 100).toFixed(2),
    timestamp: data.t ? new Date(data.t * 1000).toISOString() : new Date().toISOString(),
    source: 'Finnhub',
  };
}

/**
 * Get company profile (name, logo, exchange, sector, etc.)
 */
async function getProfile(symbol) {
  const s = symbol.trim().toUpperCase();
  const data = await finnhubGet(`/stock/profile2?symbol=${s}`, `profile:${s}`, TTL.profile);

  if (!data || !data.name) {
    throw Object.assign(
      new Error(`No company profile found for '${s}'.`),
      { statusCode: 404, code: 'PROFILE_NOT_FOUND' }
    );
  }

  return {
    symbol: s,
    name: data.name,
    logo: data.logo,
    exchange: data.exchange,
    currency: data.currency,
    country: data.country,
    industry: data.finnhubIndustry,
    ipo: data.ipo,
    marketCap: data.marketCapitalization,
    shareOutstanding: data.shareOutstanding,
    website: data.weburl,
    phone: data.phone,
    source: 'Finnhub',
  };
}

/**
 * Get company news (last 30 days).
 */
async function getCompanyNews(symbol) {
  const s = symbol.trim().toUpperCase();
  const today = new Date().toISOString().slice(0, 10);
  const past = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const data = await finnhubGet(
    `/company-news?symbol=${s}&from=${past}&to=${today}`,
    `news:${s}`,
    TTL.news
  );
  return Array.isArray(data) ? data.slice(0, 15) : [];
}

/**
 * Get general market news.
 */
async function getMarketNews(category = 'general') {
  const data = await finnhubGet(`/news?category=${category}`, `marketnews:${category}`, TTL.news);
  return Array.isArray(data) ? data.slice(0, 15) : [];
}

/**
 * Get company peers.
 */
async function getPeers(symbol) {
  const s = symbol.trim().toUpperCase();
  const data = await finnhubGet(`/stock/peers?symbol=${s}`, `peers:${s}`, TTL.peers);
  return Array.isArray(data) ? data.filter((p) => p !== s).slice(0, 10) : [];
}

/**
 * Get basic financial metrics.
 */
async function getMetrics(symbol) {
  const s = symbol.trim().toUpperCase();
  const data = await finnhubGet(`/stock/metric?symbol=${s}&metric=all`, `metrics:${s}`, TTL.metrics);
  if (!data || !data.metric) {
    throw Object.assign(new Error('Data is not available with the current Finnhub API plan.'), {
      statusCode: 403, code: 'PLAN_RESTRICTED',
    });
  }
  return { symbol: s, metric: data.metric, source: 'Finnhub' };
}

/**
 * Get analyst recommendations.
 */
async function getRecommendations(symbol) {
  const s = symbol.trim().toUpperCase();
  const data = await finnhubGet(`/stock/recommendation?symbol=${s}`, `rec:${s}`, TTL.recommendations);
  return Array.isArray(data) ? data.slice(0, 6) : [];
}

/**
 * Get earnings calendar.
 */
async function getEarnings(symbol) {
  const s = symbol.trim().toUpperCase();
  const data = await finnhubGet(`/stock/earnings?symbol=${s}`, `earnings:${s}`, TTL.earnings);
  return Array.isArray(data) ? data.slice(0, 8) : [];
}

/**
 * Get US market status.
 */
async function getMarketStatus() {
  const data = await finnhubGet(`/stock/market-status?exchange=US`, `status:US`, TTL.status);
  return {
    exchange: 'US',
    isOpen: data.isOpen,
    holiday: data.holiday || null,
    session: data.session || null,
    timezone: 'America/New_York',
    source: 'Finnhub',
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  searchSymbol,
  getQuote,
  getProfile,
  getCompanyNews,
  getMarketNews,
  getPeers,
  getMetrics,
  getRecommendations,
  getEarnings,
  getMarketStatus,
};

