'use strict';

require('dotenv').config();

const app = require('./app');
const { verifyConnectivity, closeDriver } = require('./src/config/db');

const PORT = process.env.PORT || 3000;

// ── Startup ───────────────────────────────────────────────────────────────────
const start = async () => {
  try {
    // Fail fast: verify DB is reachable before accepting any traffic
    await verifyConnectivity();

    const server = app.listen(PORT, () => {
      console.log(`[Server] Listening on port ${PORT} (NODE_ENV=${process.env.NODE_ENV || 'development'})`);
    });

    // ── Graceful Shutdown ────────────────────────────────────────────────────
    // Handles SIGTERM (sent by Docker / Kubernetes) and SIGINT (Ctrl+C)
    const gracefulShutdown = async (signal) => {
      console.log(`\n[Server] ${signal} received. Starting graceful shutdown...`);

      // Stop accepting new connections; finish in-flight requests
      server.close(async () => {
        console.log('[Server] HTTP server closed.');
        try {
          await closeDriver();
        } catch (err) {
          console.error('[Server] Error closing DB driver:', err.message);
        }
        console.log('[Server] Shutdown complete. Exiting.');
        process.exit(0);
      });

      // Force-kill if shutdown takes more than 10 seconds
      setTimeout(() => {
        console.error('[Server] Graceful shutdown timed out. Force exiting.');
        process.exit(1);
      }, 10_000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // ── Unhandled Rejections & Exceptions ────────────────────────────────────
    process.on('unhandledRejection', (reason) => {
      console.error('[Process] Unhandled Promise Rejection:', reason);
    });

    process.on('uncaughtException', (err) => {
      console.error('[Process] Uncaught Exception:', err);
      gracefulShutdown('uncaughtException');
    });

  } catch (err) {
    console.error('[Startup] Failed to start server:', err.message);
    process.exit(1);
  }
};

start();
