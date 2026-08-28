'use strict';

/**
 * Catch-all middleware for unmatched routes.
 * Forwards a structured 404 error to the central error handler.
 */
const notFound = (req, res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
};

module.exports = notFound;
