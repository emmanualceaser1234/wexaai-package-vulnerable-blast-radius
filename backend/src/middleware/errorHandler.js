'use strict';

/**
 * Central error-handling middleware for Express.
 * Must have 4 arguments so Express recognises it as an error handler.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  console.error(`[Error] ${req.method} ${req.path} → ${statusCode}: ${err.message}`);

  res.status(statusCode).json({
    error: {
      status: statusCode,
      message: err.message || 'Internal Server Error',
      // Never expose stack traces in production
      ...(isProduction ? {} : { stack: err.stack }),
    },
  });
};

module.exports = errorHandler;
