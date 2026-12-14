require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const tradingRoutes = require('./routes/tradingRoutes');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const MONGODB_URI = process.env.MONGODB_URI;

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / curl / Postman requests or any localhost Vite origin
      if (!origin || ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

const MONGO_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

// GET /api/health — Reports server & MongoDB Atlas connection status
app.get('/api/health', (_req, res) => {
  const readyState = mongoose.connection.readyState;
  const isConnected = readyState === 1;
  res.status(isConnected ? 200 : 503).json({
    ok: isConnected,
    service: 'tradesense-server',
    port: PORT,
    mongodb: {
      readyState,
      status: MONGO_STATES[readyState] || 'unknown',
      database: mongoose.connection.name || null,
      host: mongoose.connection.host || null,
    },
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/trading', tradingRoutes);

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Central error handler
app.use((err, _req, res, _next) => {
  console.error('[TradeSense Server Error]', err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

async function startServer() {
  if (!MONGODB_URI) {
    console.error('[TradeSense Server] Missing MONGODB_URI in server/.env');
  } else {
    try {
      await mongoose.connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 8000,
      });
      console.log(`[TradeSense Server] Connected to MongoDB Atlas (${mongoose.connection.name})`);
    } catch (err) {
      console.error('[TradeSense Server] Initial MongoDB connection failed:', err.message);
    }
  }

  mongoose.connection.on('disconnected', () => {
    console.warn('[TradeSense Server] MongoDB disconnected');
  });
  mongoose.connection.on('reconnected', () => {
    console.log('[TradeSense Server] MongoDB reconnected');
  });

  app.listen(PORT, () => {
    console.log(`[TradeSense Server] Express API listening on http://localhost:${PORT}`);
  });
}

startServer();
