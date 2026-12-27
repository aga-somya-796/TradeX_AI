const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const path = require('path');

// Load environment configuration
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

const connectDB = require('./config/db');

// Route imports
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const watchlistRoutes = require('./routes/watchlistRoutes');
const portfolioRoutes = require('./routes/portfolioRoutes');
const tradingRoutes = require('./routes/tradingRoutes');
const marketRoutes = require('./routes/marketRoutes');
const analysisRoutes    = require('./routes/analysisRoutes');
const predictionRoutes  = require('./routes/predictionRoutes');
const lstmRoutes        = require('./routes/lstmRoutes');
const ensembleRoutes    = require('./routes/ensembleRoutes');
const assistantRoutes   = require('./routes/assistantRoutes');

const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Connect to MongoDB
connectDB();

// 1. Security Headers Middleware
app.use(helmet());

// 2. CORS configuration for credentials and frontend origins (supporting both localhost and 127.0.0.1)
const allowedOrigins = [
  FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// 3. Body parsers and cookie middleware
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// 4. Rate limiter for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Too many authentication attempts from this IP, please try again in 15 minutes.',
  },
});
app.use('/api/auth', authLimiter);

// 5. Primary Application Routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/trading', tradingRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/ml/predictions', predictionRoutes);
app.use('/api/ml/lstm', lstmRoutes);
app.use('/api/ml/ensemble', ensembleRoutes);
app.use('/api/assistant', assistantRoutes);

// Root informational endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'TradeX AI REST API',
    version: '1.0.0',
    status: 'active',
    healthCheck: '/api/health',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      watchlist: '/api/watchlist',
      portfolio: '/api/portfolio',
      trading: '/api/trading',
      market: '/api/market',
      analysis: '/api/analysis',
      mlPredictions: '/api/ml/predictions',
    },
  });
});

// 6. Centralized 404 & Error Handling
app.use(notFound);
app.use(errorHandler);

// Start server
const server = app.listen(PORT, () => {
  console.log(`[TradeX Backend] Server is running on port ${PORT}`);
  console.log(`[TradeX Backend] Health check: http://localhost:${PORT}/api/health`);
  console.log(`[TradeX Backend] Allowed Frontend Origin: ${FRONTEND_URL}`);
});

module.exports = { app, server };
