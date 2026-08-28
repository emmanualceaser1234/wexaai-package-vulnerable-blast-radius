'use strict';

const neo4j = require('neo4j-driver');

const URI = process.env.COGNODB_URI;
const USER = process.env.COGNODB_USER;
const PASSWORD = process.env.COGNODB_PASSWORD;

if (!URI || !USER || !PASSWORD) {
  console.error('[DB] Missing CognoDB environment variables. Check your .env file.');
  process.exit(1);
}

const driver = neo4j.driver(URI, neo4j.auth.basic(USER, PASSWORD), {
  maxConnectionPoolSize: 50,
  connectionAcquisitionTimeout: 5000, // ms — fail fast if pool is exhausted
});

/**
 * Verifies the driver can reach the database.
 * Called at startup to fail fast if misconfigured.
 */
const verifyConnectivity = async () => {
  await driver.verifyConnectivity();
  console.log(`[DB] Successfully connected to CognoDB at ${URI}`);
};

/**
 * Cleanly closes all pooled connections.
 * Called during graceful shutdown.
 */
const closeDriver = async () => {
  await driver.close();
  console.log('[DB] Connection pool closed.');
};

module.exports = { driver, verifyConnectivity, closeDriver };
