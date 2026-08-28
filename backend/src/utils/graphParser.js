'use strict';

/**
 * Parses a flat array of Neo4j records (containing paths or individual nodes/rels)
 * into a clean { nodes[], edges[] } structure for the API response.
 */
const parseGraphData = (records) => {
  const nodesMap = new Map();
  const edgesMap = new Map();

  records.forEach(record => {
    if (record.keys.includes('path')) {
      const path = record.get('path');
      if (path && path.segments) {
        path.segments.forEach(segment => {
          _addNode(nodesMap, segment.start);
          _addNode(nodesMap, segment.end);
          _addEdge(edgesMap, segment.relationship);
        });
      }
    } else if (record.keys.includes('n') && record.keys.includes('r') && record.keys.includes('m')) {
      _addNode(nodesMap, record.get('n'));
      _addNode(nodesMap, record.get('m'));
      _addEdge(edgesMap, record.get('r'));
    } else if (record.keys.includes('n')) {
      _addNode(nodesMap, record.get('n'));
    }
  });

  return {
    nodes: Array.from(nodesMap.values()),
    edges: Array.from(edgesMap.values()),
  };
};

const _addNode = (nodesMap, node) => {
  if (!node || !node.identity) return;
  const id = node.identity.toString();
  if (!nodesMap.has(id)) {
    nodesMap.set(id, {
      id,
      label: node.labels?.[0] ?? 'Unknown',
      ...node.properties,
    });
  }
};

const _addEdge = (edgesMap, rel) => {
  if (!rel || !rel.identity) return;
  const id = rel.identity.toString();
  if (!edgesMap.has(id)) {
    edgesMap.set(id, {
      id,
      source: rel.start.toString(),
      target: rel.end.toString(),
      label: rel.type,
    });
  }
};

module.exports = { parseGraphData };
