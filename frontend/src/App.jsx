import React, { useState, useEffect } from 'react';
import KPICards from './components/KPICards';
import ForecastingView from './components/ForecastingView';
import StoreAdvisor from './components/StoreAdvisor';
import SQLConsole from './components/SQLConsole';

// SVG Navigation Icon Components
const LayoutIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>
);
const BrainIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="M12 6v12"/><path d="M8 10h8"/></svg>
);
const TruckIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
);
const DatabaseIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>
);
const RefreshIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
);

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [kpiData, setKpiData] = useState(null);
  const [stores, setStores] = useState([]);
  const [forecastData, setForecastData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAllData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch KPIs
      const kpisRes = await fetch("http://localhost:8000/api/kpis");
      // Fetch Stores
      const storesRes = await fetch("http://localhost:8000/api/stores");
      // Fetch Forecast
      const forecastRes = await fetch("http://localhost:8000/api/forecast");

      if (kpisRes.ok && storesRes.ok && forecastRes.ok) {
        const kpis = await kpisRes.json();
        const strList = await storesRes.json();
        const fc = await forecastRes.json();

        setKpiData(kpis);
        setStores(strList);
        setForecastData(fc);
      } else {
        setError("Failed to fetch operational schemas from backend API.");
      }
    } catch (err) {
      setError("Unable to connect to the Spixo backend server on port 8000. Run backend first!");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Simple render trend line helper for daily orders
  const renderOrdersTrend = () => {
    if (!kpiData || !kpiData.daily_trends || kpiData.daily_trends.length === 0) return null;
    const trends = kpiData.daily_trends;
    
    // Scale properties
    const width = 500;
    const height = 180;
    const padding = 20;
    
    const maxVal = Math.max(...trends.map(t => t.total_orders), 100);
    const minVal = Math.min(...trends.map(t => t.total_orders), 0);
    const yRange = maxVal - minVal;
    
    const getX = (idx) => padding + (idx / (trends.length - 1)) * (width - 2 * padding);
    const getY = (val) => height - padding - ((val - minVal) / yRange) * (height - 2 * padding);
    
    let path = '';
    trends.forEach((t, idx) => {
      const x = getX(idx);
      const y = getY(t.total_orders);
      if (idx === 0) path += `M ${x} ${y}`;
      else path += ` L ${x} ${y}`;
    });
    
    return (
      <div style={{ width: '100%' }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="auto" style={{ overflow: 'visible' }}>
          <path d={path} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
          {trends.map((t, idx) => (
            <g key={idx}>
              <circle cx={getX(idx)} cy={getY(t.total_orders)} r="4" fill="var(--bg-dark)" stroke="var(--primary)" strokeWidth="2" />
              {/* labels on edges */}
              {(idx === 0 || idx === trends.length - 1) && (
                <text x={getX(idx)} y={getY(t.total_orders) - 10} fill="var(--text-primary)" fontSize="9" fontWeight="bold" textAnchor="middle">
                  {t.total_orders}
                </text>
              )}
            </g>
          ))}
          {/* horizontal guidelines */}
          <line x1={padding} y1={getY(maxVal)} x2={width - padding} y2={getY(maxVal)} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
          <line x1={padding} y1={getY(minVal)} x2={width - padding} y2={getY(minVal)} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
          <text x={padding} y={height - 2} fill="var(--text-muted)" fontSize="9">{trends[0].date.substring(5)}</text>
          <text x={width - padding} y={height - 2} fill="var(--text-muted)" fontSize="9" textAnchor="end">{trends[trends.length-1].date.substring(5)}</text>
        </svg>
      </div>
    );
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '60vh', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: '3px solid rgba(139, 92, 246, 0.2)', borderTopColor: 'var(--primary)', animation: 'spin 1s linear infinite' }}></div>
          <span style={{ color: 'var(--text-secondary)' }}>Synchronizing inventory and forecasting engines...</span>
          <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
      );
    }

    if (error) {
      return (
        <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', border: '1px solid var(--accent-red)', background: 'rgba(244, 63, 94, 0.05)', maxWidth: '600px', margin: '4rem auto' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
          <h2 style={{ color: 'var(--accent-red)', marginBottom: '1rem' }}>Connection Failed</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.95rem' }}>{error}</p>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '10px', textAlign: 'left', fontFamily: 'monospace', marginBottom: '2rem' }}>
            To run the backend server:<br />
            1. Open a new terminal<br />
            2. Run: <span style={{ color: 'var(--primary)' }}>backend/venv/Scripts/python -m uvicorn backend.app:app --reload</span>
          </div>
          <button onClick={fetchAllData}>Retry Connection</button>
        </div>
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return (
          <div className="fade-in">
            <div className="page-title-section">
              <div>
                <h1>Real-Time Operations Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                  Live delivery metrics, stock counts, and daily peak demand analytics
                </p>
              </div>
              <button className="secondary" onClick={fetchAllData}>
                <RefreshIcon /> Refresh Metrics
              </button>
            </div>

            <KPICards data={kpiData?.summary} />

            <div className="grid-2">
              {/* Daily Order volume trends */}
              <div className="glass-card">
                <h2>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)' }}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                  Daily Order Volume Trend (14d)
                </h2>
                <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', height: '200px' }}>
                  {renderOrdersTrend()}
                </div>
              </div>

              {/* Best Selling Products list */}
              <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
                <h2>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-emerald)' }}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                  Fastest-Moving Grocery SKUs
                </h2>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem', flexGrow: 1, justifyContent: 'center' }}>
                  {kpiData?.top_sellers?.map((item, idx) => {
                    const maxSales = kpiData.top_sellers[0].total_sales || 1;
                    const percent = (item.total_sales / maxSales) * 100;
                    
                    return (
                      <div key={item.sku_id} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                          <div>
                            <strong>{item.product_name}</strong>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>({item.category})</span>
                          </div>
                          <strong>{item.total_qty} units (${item.total_sales.toFixed(2)})</strong>
                        </div>
                        <div style={{ height: '6px', background: 'rgba(255,255,255,0.02)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div 
                            style={{ 
                              height: '100%', 
                              background: 'linear-gradient(90deg, var(--primary), var(--accent-emerald))',
                              width: `${percent}%`,
                              borderRadius: '3px'
                            }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Dark Store Operations Summary Table */}
            <div className="glass-card">
              <h2>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-yellow)' }}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                Dark Stores Logistics Health
              </h2>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Store Name</th>
                      <th>Location</th>
                      <th>Out of Stock SKUs</th>
                      <th>Low Stock SKUs</th>
                      <th>Stockout Rate</th>
                      <th>Avg Delivery Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stores.map(s => (
                      <tr key={s.store_id} style={{ cursor: 'pointer' }} onClick={() => setActiveTab('operations')}>
                        <td style={{ fontWeight: '600' }}>{s.store_name}</td>
                        <td>{s.location}</td>
                        <td style={{ color: s.out_of_stock_count > 0 ? 'var(--accent-red)' : 'var(--text-primary)' }}>
                          {s.out_of_stock_count > 0 ? (
                            <span style={{ fontWeight: 'bold' }}>{s.out_of_stock_count} SKUs</span>
                          ) : '0'}
                        </td>
                        <td>{s.low_stock_count} SKUs</td>
                        <td style={{ fontWeight: 'bold', color: s.stockout_rate > 5 ? 'var(--accent-red)' : 'var(--accent-green)' }}>
                          {s.stockout_rate}%
                        </td>
                        <td>{s.avg_delivery_time} mins</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      case 'forecasting':
        return <ForecastingView forecastData={forecastData} stores={stores} />;
      case 'operations':
        return <StoreAdvisor stores={stores} onRefreshStores={fetchAllData} />;
      case 'sql':
        return <SQLConsole />;
      default:
        return null;
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <div className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">S</div>
          <div>
            <div className="logo-text">Spixo</div>
            <div className="logo-tag">Dark-Store Ops</div>
          </div>
        </div>

        <ul className="nav-menu">
          <li 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutIcon /> Overview Dashboard
          </li>
          <li 
            className={`nav-item ${activeTab === 'forecasting' ? 'active' : ''}`}
            onClick={() => setActiveTab('forecasting')}
          >
            <BrainIcon /> Demand Forecasting
          </li>
          <li 
            className={`nav-item ${activeTab === 'operations' ? 'active' : ''}`}
            onClick={() => setActiveTab('operations')}
          >
            <TruckIcon /> Store Operations
          </li>
          <li 
            className={`nav-item ${activeTab === 'sql' ? 'active' : ''}`}
            onClick={() => setActiveTab('sql')}
          >
            <DatabaseIcon /> SQL Playground
          </li>
        </ul>

        <div className="sidebar-footer">
          Spixo Admin Engine<br />
          v1.2.0 • June 2026
        </div>
      </div>

      {/* Main Panel Content */}
      <div className="main-content">
        {renderContent()}
      </div>
    </div>
  );
}
