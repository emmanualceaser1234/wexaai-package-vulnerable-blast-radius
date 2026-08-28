'use strict';

const { driver } = require('../config/db');
const { parseGraphData } = require('../utils/graphParser');

/**
 * GET /api/health
 * Verifies database reachability.
 */
const healthCheck = async (req, res, next) => {
  const session = driver.session();
  try {
    await session.executeRead(tx => tx.run('RETURN 1'));
    res.json({ status: 'ok', database: 'Connected to CognoDB' });
  } catch (err) {
    const error = new Error('CognoDB is unreachable');
    error.statusCode = 503;
    next(error);
  } finally {
    await session.close();
  }
};

/**
 * GET /api/search-options
 * Returns all known CVEs, Services, and Packages for populating UI dropdowns.
 */
const getSearchOptions = async (req, res, next) => {
  const session = driver.session();
  try {
    const [cveResult, svcResult, pkgResult] = await Promise.all([
      session.executeRead(tx => tx.run('MATCH (v:Vulnerability) RETURN v.cveId AS id ORDER BY id')),
      session.executeRead(tx => tx.run('MATCH (s:Service) RETURN s.name AS id ORDER BY id')),
      session.executeRead(tx => tx.run('MATCH (p:Package) RETURN p.name AS id ORDER BY id')),
    ]);

    res.json({
      vulnerabilities: cveResult.records.map(r => r.get('id')),
      services: svcResult.records.map(r => r.get('id')),
      packages: pkgResult.records.map(r => r.get('id')),
    });
  } catch (err) {
    next(err);
  } finally {
    await session.close();
  }
};

/**
 * GET /api/explore?type=vulnerability|service|package|all&query=<value>
 * Executes multi-hop Cypher traversal based on search type.
 */
const explore = async (req, res, next) => {
  const { type, query } = req.query;
  const VALID_TYPES = ['vulnerability', 'service', 'package', 'all'];

  if (!VALID_TYPES.includes(type)) {
    const err = new Error(`Invalid type "${type}". Must be one of: ${VALID_TYPES.join(', ')}`);
    err.statusCode = 400;
    return next(err);
  }
  if (type !== 'all' && (!query || typeof query !== 'string' || query.trim() === '')) {
    const err = new Error('Query parameter is required for this search type.');
    err.statusCode = 400;
    return next(err);
  }

  const session = driver.session();
  try {
    let result;
    const q = query ? query.trim() : '';

    if (type === 'vulnerability') {
      result = await session.executeRead(tx => tx.run(
        `MATCH path = (v:Vulnerability {cveId: $q})<-[:HAS_VULNERABILITY]-(p:Package)<-[:DEPENDS_ON*0..5]-(s:Service) RETURN path`,
        { q }
      ));
      if (!result.records.length) {
        result = await session.executeRead(tx => tx.run(
          `MATCH path = (v:Vulnerability {cveId: $q})<-[:HAS_VULNERABILITY]-(p:Package) RETURN path`,
          { q }
        ));
      }
      if (!result.records.length) {
        result = await session.executeRead(tx => tx.run(
          `MATCH (v:Vulnerability {cveId: $q}) RETURN v AS n`, { q }
        ));
      }
    } else if (type === 'service') {
      result = await session.executeRead(tx => tx.run(
        `MATCH path = (s:Service {name: $q})-[*1..5]->(m) RETURN path`,
        { q }
      ));
      if (!result.records.length) {
        result = await session.executeRead(tx => tx.run(
          `MATCH (s:Service {name: $q}) RETURN s AS n`, { q }
        ));
      }
    } else if (type === 'package') {
      result = await session.executeRead(tx => tx.run(
        `MATCH path = (n)-[*1..5]->(p:Package {name: $q}) RETURN path
         UNION
         MATCH path = (p:Package {name: $q})-[*1..5]->(m) RETURN path`,
        { q }
      ));
      if (!result.records.length) {
        result = await session.executeRead(tx => tx.run(
          `MATCH (p:Package {name: $q}) RETURN p AS n`, { q }
        ));
      }
    } else {
      // type === 'all' — limit depth to 2 hops to prevent runaway queries
      result = await session.executeRead(tx => tx.run(
        `MATCH path = ()-[*1..2]->() RETURN path`
      ));
    }

    res.json(parseGraphData(result.records));
  } catch (err) {
    next(err);
  } finally {
    await session.close();
  }
};

/**
 * GET /api/expand/:nodeId
 * Returns all 1-hop neighbours of a given node (for interactive expansion).
 */
const expandNode = async (req, res, next) => {
  const { nodeId } = req.params;

  if (!nodeId || isNaN(Number(nodeId))) {
    const err = new Error('nodeId must be a valid integer.');
    err.statusCode = 400;
    return next(err);
  }

  const session = driver.session();
  try {
    const result = await session.executeRead(tx => tx.run(
      `MATCH path = (n)-[r]-(m) WHERE id(n) = toInteger($nodeId) RETURN path`,
      { nodeId }
    ));
    res.json(parseGraphData(result.records));
  } catch (err) {
    next(err);
  } finally {
    await session.close();
  }
};

module.exports = { healthCheck, getSearchOptions, explore, expandNode };
