'use strict';

const morgan = require('morgan');

/**
 * HTTP request logger using Morgan.
 * Uses 'dev' format in development, 'combined' (Apache-style) in production.
 */
const requestLogger = morgan(
  process.env.NODE_ENV === 'production' ? 'combined' : 'dev'
);

module.exports = requestLogger;
