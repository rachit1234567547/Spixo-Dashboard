import React, { useState } from 'react';

const SUGGESTED_QUERIES = [
  {
    label: "Show All Dark Stores",
    query: "SELECT store_id, store_name, location, capacity_sqft, operating_hours FROM stores;"
  },
  {
    label: "Category-wise Daily Sales Summary",
    query: "SELECT \n  s.category, \n  COUNT(o.order_id) as total_orders,\n  SUM(o.quantity) as items_sold,\n  ROUND(SUM(o.quantity * o.price_per_unit), 2) as total_revenue\nFROM orders o\nJOIN skus s ON o.sku_id = s.sku_id\nWHERE o.fulfillment_status != 'stockout'\nGROUP BY s.category\nORDER BY total_revenue DESC;"
  },
  {
    label: "Find Items Currently Out-of-Stock",
    query: "SELECT \n  i.store_id,\n  st.store_name,\n  i.sku_id,\n  s.product_name,\n  s.category,\n  i.stock_level\nFROM inventory i\nJOIN stores st ON i.store_id = st.store_id\nJOIN skus s ON i.sku_id = s.sku_id\nWHERE i.stock_level = 0\nORDER BY i.store_id, s.category;"
  },
  {
    label: "Dark-Store Order and Logistics Performance",
    query: "SELECT \n  o.store_id, \n  st.store_name,\n  COUNT(*) as total_orders,\n  ROUND(AVG(o.delivery_time_mins), 1) as avg_delivery_time_mins,\n  SUM(CASE WHEN o.fulfillment_status = 'delayed' THEN 1 ELSE 0 END) as delayed_count,\n  SUM(CASE WHEN o.fulfillment_status = 'stockout' THEN 1 ELSE 0 END) as stockout_count,\n  ROUND((SUM(CASE WHEN o.fulfillment_status != 'stockout' THEN 1 ELSE 0 END) * 100.0 / COUNT(*)), 2) as fulfillment_rate\nFROM orders o\nJOIN stores st ON o.store_id = st.store_id\nGROUP BY o.store_id\nORDER BY fulfillment_rate DESC;"
  },
  {
    label: "Show Top 10 High-Price SKUs",
    query: "SELECT sku_id, product_name, category, price, unit \nFROM skus \nWHERE price > 5.0 \nORDER BY price DESC \nLIMIT 10;"
  }
];

export default function SQLConsole() {
  const [query, setQuery] = useState(SUGGESTED_QUERIES[0].query);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const executeQuery = async (queryString) => {
    setLoading(true);
    setErrorMessage(null);
    setResults(null);
    
    try {
      const res = await fetch("http://localhost:8000/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: queryString })
      });
      
      if (res.ok) {
        const data = await res.json();
        if (data.error) {
          setErrorMessage(data.error);
        } else {
          setResults(data);
        }
      } else {
        const errText = await res.text();
        setErrorMessage(`Server Error: ${errText}`);
      }
    } catch (err) {
      setErrorMessage(`Network Error: Failed to contact the backend SQL service. Make sure backend is running.`);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionClick = (qStr) => {
    setQuery(qStr);
    executeQuery(qStr);
  };

  return (
    <div className="fade-in">
      <div className="page-title-section">
        <div>
          <h1>SQL Playground Terminal</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Execute analytical SQL queries directly on the live simulated Spixo SQLite database
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
        <h4 className="query-suggestions-title">Pre-built Analytical Queries (Click to run)</h4>
        <div className="sql-suggestions-list">
          {SUGGESTED_QUERIES.map((item, idx) => (
            <button 
              key={idx} 
              className="sql-suggestion-badge" 
              onClick={() => handleSuggestionClick(item.query)}
              style={{ background: 'rgba(255,255,255,0.02)', padding: '0.5rem 0.75rem', border: '1px solid var(--card-border)', borderRadius: '8px', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sql-terminal-wrapper">
        <div className="sql-terminal-header">
          <div className="terminal-dots">
            <span className="terminal-dot red"></span>
            <span className="terminal-dot yellow"></span>
            <span className="terminal-dot green"></span>
          </div>
          <span className="terminal-title">spixo_analytics_terminal.sql</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>SQLite 3</span>
        </div>

        <div className="sql-editor-container">
          <textarea
            className="sql-textarea"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="-- Write your SQL query here e.g.\nSELECT * FROM stores;"
            spellCheck="false"
          />
        </div>

        <div className="sql-terminal-actions">
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Press Execute to run. End queries with semicolons.
          </span>
          <button 
            onClick={() => executeQuery(query)}
            disabled={loading}
            style={{ padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}
          >
            {loading ? "Executing..." : "Execute Query"}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div 
          className="glass-card" 
          style={{ 
            marginTop: '1.5rem', 
            borderColor: 'var(--accent-red)', 
            background: 'rgba(244, 63, 94, 0.05)', 
            color: 'var(--accent-red)',
            fontFamily: 'monospace',
            padding: '1.25rem',
            fontSize: '0.85rem',
            whiteSpace: 'pre-wrap'
          }}
        >
          <strong>SQL Execution Error:</strong><br />
          {errorMessage}
        </div>
      )}

      {results && (
        <div className="glass-card" style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              Query Output Result
            </h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--accent-green)', fontWeight: '600' }}>
              {results.message}
            </span>
          </div>

          {results.columns && results.columns.length > 0 ? (
            <div className="table-container" style={{ maxHeight: '350px', overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    {results.columns.map((col, idx) => (
                      <th key={idx} style={{ position: 'sticky', top: 0, zIndex: 1, background: '#0e0e15' }}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {results.columns.map((col, cIdx) => {
                        const val = row[col];
                        return (
                          <td key={cIdx} style={{ fontFamily: typeof val === 'number' ? 'monospace' : 'inherit' }}>
                            {val === null ? <em style={{ color: 'var(--text-muted)' }}>null</em> : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ padding: '1rem 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Empty result set or command executed successfully.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
