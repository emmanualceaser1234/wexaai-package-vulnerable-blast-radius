import React, { useState, useEffect, useRef, useCallback } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { Search, ShieldAlert, Activity, Server, Zap, Database } from 'lucide-react';
import './index.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

function App() {
  const [searchMode, setSearchMode] = useState('vulnerability'); // vulnerability, service, package, all
  const [query, setQuery] = useState('');
  const [graphData, setGraphData] = useState({ nodes: [], edges: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dbStatus, setDbStatus] = useState('checking');
  const [options, setOptions] = useState({ vulnerabilities: [], services: [], packages: [] });
  const graphRef = useRef();
  const canvasRef = useRef();
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    checkHealth();
    fetchOptions();
    const interval = setInterval(checkHealth, 10000);

    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height
        });
      }
    });
    if (canvasRef.current) observer.observe(canvasRef.current);

    return () => {
      clearInterval(interval);
      observer.disconnect();
    };
  }, []);

  const fetchOptions = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/search-options`);
      if (res.ok) {
        const data = await res.json();
        setOptions(data);
      }
    } catch (err) {
      console.error('Failed to fetch options:', err);
    }
  };

  const checkHealth = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/health`);
      if (res.ok) {
        setDbStatus('connected');
      } else {
        setDbStatus('disconnected');
      }
    } catch (err) {
      setDbStatus('disconnected');
    }
  };

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    if (searchMode !== 'all' && !query) return;

    setLoading(true);
    setError(null);
    setGraphData({ nodes: [], edges: [] });

    try {
      const res = await fetch(`${API_BASE_URL}/explore?type=${searchMode}&query=${encodeURIComponent(query)}`);
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to fetch graph data');
      }
      
      const data = await res.json();
      
      const formattedData = {
        nodes: data.nodes,
        links: data.edges.map(e => ({
          source: e.source,
          target: e.target,
          label: e.label
        }))
      };

      setGraphData(formattedData);
      
      setTimeout(() => {
        if (graphRef.current) {
          graphRef.current.zoomToFit(400, 50);
        }
      }, 500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNodeClick = async (node) => {
    if (!node || !node.id) return;
    
    try {
      const res = await fetch(`${API_BASE_URL}/expand/${node.id}`);
      if (!res.ok) return;
      const data = await res.json();
      
      setGraphData(prev => {
        const newNodes = [...prev.nodes];
        const newLinks = [...prev.links];
        
        data.nodes.forEach(n => {
          if (!newNodes.find(existing => existing.id === n.id)) {
            newNodes.push(n);
          }
        });
        
        data.edges.forEach(e => {
          // react-force-graph replaces source/target string IDs with object references during render.
          // So we must check existing.source.id if it's an object, or existing.source if it's still a string.
          const isExisting = newLinks.find(existing => {
             const existingSourceId = existing.source.id || existing.source;
             const existingTargetId = existing.target.id || existing.target;
             return existingSourceId === e.source && existingTargetId === e.target;
          });
          if (!isExisting) {
            newLinks.push({ source: e.source, target: e.target, label: e.label });
          }
        });

        return { nodes: newNodes, links: newLinks };
      });
    } catch (err) {
      console.error('Failed to expand node', err);
    }
  };

  const getNodeColor = (node) => {
    switch(node.label) {
      case 'Vulnerability': return '#ef4444';
      case 'Package': return '#f97316';
      case 'Service': return '#3b82f6';
      default: return '#94a3b8';
    }
  };

  const paintNode = useCallback((node, ctx, globalScale) => {
    const label = node.name || node.cveId || 'Unknown';
    const fontSize = 12 / globalScale;
    ctx.font = `${fontSize}px Inter, sans-serif`;
    
    ctx.beginPath();
    ctx.arc(node.x, node.y, 8, 0, 2 * Math.PI, false);
    ctx.fillStyle = getNodeColor(node);
    ctx.fill();
    
    ctx.shadowColor = getNodeColor(node);
    ctx.shadowBlur = 10;
    
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(label, node.x, node.y + 16);
  }, []);

  const calculateMetrics = () => {
    const services = graphData.nodes.filter(n => n.label === 'Service');
    const packages = graphData.nodes.filter(n => n.label === 'Package');
    const vulns = graphData.nodes.filter(n => n.label === 'Vulnerability');
    
    return {
      affectedServices: services.length,
      affectedPackages: packages.length,
      totalVulns: vulns.length,
      servicesList: services.map(s => s.name || 'Unknown')
    };
  };

  const metrics = calculateMetrics();

  const renderDropdown = () => {
    if (searchMode === 'all') return null;
    
    let currentOptions = [];
    if (searchMode === 'vulnerability') currentOptions = options.vulnerabilities;
    if (searchMode === 'service') currentOptions = options.services;
    if (searchMode === 'package') currentOptions = options.packages;

    return (
      <select 
        className="search-input" 
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{marginTop: '0.5rem'}}
      >
        <option value="" disabled>Select {searchMode}...</option>
        {currentOptions.map(opt => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    );
  };

  return (
    <div className="app-container">
      <div className="canvas-container" ref={canvasRef}>
        {graphData.nodes.length > 0 && (
          <ForceGraph2D
            ref={graphRef}
            graphData={graphData}
            nodeCanvasObject={paintNode}
            linkColor={() => 'rgba(255,255,255,0.2)'}
            linkDirectionalArrowLength={3.5}
            linkDirectionalArrowRelPos={1}
            backgroundColor="#0f172a"
            onNodeClick={handleNodeClick}
            width={dimensions.width}
            height={dimensions.height}
          />
        )}

        <div className="overlay">
          {loading && (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Exploring Graph...</p>
            </div>
          )}
          
          {!loading && error && (
            <div className="empty-state">
              <ShieldAlert size={48} color="#ef4444" style={{margin: '0 auto 1rem'}} />
              <h3 style={{marginBottom: '0.5rem'}}>Analysis Failed</h3>
              <p style={{color: 'var(--text-secondary)'}}>{error}</p>
            </div>
          )}
          
          {!loading && !error && graphData.nodes.length === 0 && (
            <div className="empty-state">
              <Activity size={48} color="#3b82f6" style={{margin: '0 auto 1rem'}} />
              <h3 style={{marginBottom: '0.5rem'}}>Ready for Exploration</h3>
              <p style={{color: 'var(--text-secondary)'}}>Use the sidebar to explore your architecture. Click on any node to expand its relationships.</p>
            </div>
          )}
        </div>
      </div>

      <aside className="sidebar">
        <div className="sidebar-header">
          <div className={`status-badge ${dbStatus}`}>
            <span className="status-dot"></span>
            {dbStatus === 'connected' ? 'CognoDB Connected' : dbStatus === 'disconnected' ? 'CognoDB Disconnected' : 'Checking Connection...'}
          </div>
          <h1>Vulnerability Explorer</h1>
          <form className="search-form" onSubmit={handleSearch} style={{flexDirection: 'column', gap: 0}}>
            <select 
              className="search-input" 
              value={searchMode}
              onChange={(e) => {
                setSearchMode(e.target.value);
                setQuery('');
              }}
            >
              <option value="vulnerability">By Vulnerability (CVE)</option>
              <option value="service">By Service</option>
              <option value="package">By Package</option>
              <option value="all">Entire Graph</option>
            </select>
            
            {renderDropdown()}
            
            <button 
              type="submit" 
              className="btn-primary" 
              disabled={loading || dbStatus === 'disconnected' || (searchMode !== 'all' && !query)}
              style={{marginTop: '0.5rem'}}
            >
              <Search size={18} style={{marginRight: '0.5rem'}} /> Explore
            </button>
          </form>
          <div style={{fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.75rem', textAlign: 'center'}}>
            ✨ Tip: Click any node on the graph to expand it!
          </div>
        </div>

        <div className="sidebar-content">
          {graphData.nodes.length > 0 && (
            <>
              <div className="metrics-grid">
                <div className="metric-card" style={{gridColumn: '1 / -1', padding: '0.75rem'}}>
                   <div className="metric-value" style={{color: '#f8fafc', fontSize: '1.5rem'}}>{graphData.nodes.length}</div>
                   <div className="metric-label">Total Nodes Displayed</div>
                </div>
                <div className="metric-card">
                  <div className="metric-value" style={{color: 'var(--accent)'}}>{metrics.affectedServices}</div>
                  <div className="metric-label">Services</div>
                </div>
                <div className="metric-card">
                  <div className="metric-value" style={{color: 'var(--warning)'}}>{metrics.affectedPackages}</div>
                  <div className="metric-label">Packages</div>
                </div>
                <div className="metric-card" style={{gridColumn: '1 / -1'}}>
                  <div className="metric-value" style={{color: 'var(--danger)'}}>{metrics.totalVulns}</div>
                  <div className="metric-label">Vulnerabilities</div>
                </div>
              </div>

              <div className="list-section">
                <h3><Server size={14} style={{display: 'inline', verticalAlign: 'middle', marginRight: '4px'}} /> Services in View</h3>
                <div className="service-list">
                  {metrics.servicesList.map((name, i) => (
                    <div key={i} className="service-item">
                      <span className="service-name">{name}</span>
                    </div>
                  ))}
                  {metrics.servicesList.length === 0 && (
                    <div style={{color: 'var(--text-secondary)', fontSize: '0.875rem'}}>No services in current view.</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

export default App;
