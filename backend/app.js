'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const requestLogger = require('./src/middleware/requestLogger');
const graphRoutes = require('./src/routes/graph.routes');
const notFound = require('./src/middleware/notFound');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();

// ── Security Headers ──────────────────────────────────────────────────────────
// Sets X-Content-Type-Options, X-Frame-Options, Strict-Transport-Security, etc.
app.use(helmet());

// Allow all origins for the public demo
app.use(cors());

// ── Rate Limiting ─────────────────────────────────────────────────────────────
// 200 requests per 15 minutes per IP — blocks brute force and API scraping
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,  // Returns rate limit info in RateLimit-* headers
  legacyHeaders: false,
  message: { error: { status: 429, message: 'Too many requests. Please slow down.' } },
});
app.use(limiter);

// ── Request Logging ───────────────────────────────────────────────────────────
app.use(requestLogger);

// ── Body Parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' })); // Reject oversized JSON payloads

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api', graphRoutes);

// ── 404 & Error Handling ──────────────────────────────────────────────────────
// IMPORTANT: order matters — notFound must come before errorHandler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
