import React, { useState, useMemo } from 'react';

// Custom SVG Chart Component for zero dependencies and high reliability
function DemandForecastChart({ history, tomorrowStandard, tomorrowPromo }) {
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Combine history and tomorrow's scenarios
  // History: [{date, demand}] -> length up to 10
  // Tomorrow standard: value
  // Tomorrow promo: value

  const chartData = useMemo(() => {
    if (!history || history.length === 0) return [];
    
    // Sort history chronologically
    const sortedHist = [...history].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    // Extract last 10 points
    const points = sortedHist.slice(-10).map((p, idx) => ({
      index: idx,
      label: p.date.substring(5), // MM-DD
      demand: p.demand,
      type: 'history'
    }));

    const lastIdx = points.length - 1;
    const lastDemand = points[lastIdx]?.demand || 0;

    // Standard Tomorrow
    const standardPoint = {
      index: lastIdx + 1,
      label: 'Std (Tmrw)',
      demand: tomorrowStandard,
      type: 'standard'
    };

    // Promo Tomorrow
    const promoPoint = {
      index: lastIdx + 1,
      label: 'Promo (Tmrw)',
      demand: tomorrowPromo,
      type: 'promo'
    };

    return {
      points,
      standardPoint,
      promoPoint,
      allPoints: [...points, standardPoint] // For bounding calculations
    };
  }, [history, tomorrowStandard, tomorrowPromo]);

  if (chartData.length === 0 || !chartData.points) {
    return <div style={{ color: 'var(--text-muted)' }}>No historical data points to chart</div>;
  }

  const { points, standardPoint, promoPoint, allPoints } = chartData;

  // Chart layout specs
  const width = 600;
  const height = 300;
  const paddingLeft = 45;
  const paddingRight = 45;
  const paddingTop = 30;
  const paddingBottom = 40;

  // Calculate scales
  const maxDemand = Math.max(
    ...points.map(p => p.demand),
    tomorrowStandard,
    tomorrowPromo,
    10 // base minimum max to avoid division by zero
  );
  
  const yMax = Math.ceil(maxDemand * 1.15); // Add padding on top
  const xSpan = points.length; // Number of history intervals + 1 tomorrow

  const getX = (index) => {
    return paddingLeft + (index / xSpan) * (width - paddingLeft - paddingRight);
  };

  const getY = (value) => {
    return height - paddingBottom - (value / yMax) * (height - paddingTop - paddingBottom);
  };

  // Build standard path (history + tomorrow standard)
  let standardPath = '';
  points.forEach((p, idx) => {
    const x = getX(p.index);
    const y = getY(p.demand);
    if (idx === 0) {
      standardPath += `M ${x} ${y}`;
    } else {
      standardPath += ` L ${x} ${y}`;
    }
  });
  
  // Add tomorrow standard
  const tomorrowX = getX(standardPoint.index);
  const tomorrowStdY = getY(standardPoint.demand);
  standardPath += ` L ${tomorrowX} ${tomorrowStdY}`;

  // Build promo path branching from today (last history point) to tomorrow promo
  const todayPoint = points[points.length - 1];
  const todayX = getX(todayPoint.index);
  const todayY = getY(todayPoint.demand);
  const tomorrowPromoY = getY(promoPoint.demand);
  const promoPath = `M ${todayX} ${todayY} L ${tomorrowX} ${tomorrowPromoY}`;

  // Generate gridlines
  const gridLines = [];
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = Math.round((yMax / ticks) * i);
    gridLines.push(val);
  }

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" style={{ overflow: 'visible' }}>
        {/* Grid lines */}
        {gridLines.map((val, idx) => {
          const y = getY(val);
          return (
            <g key={idx} opacity={0.15}>
              <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--text-muted)" strokeWidth="1" />
              <text x={paddingLeft - 10} y={y + 4} fill="var(--text-primary)" fontSize="10" textAnchor="end">{val}</text>
            </g>
          );
        })}

        {/* X axis labels */}
        {points.map((p, idx) => (
          <text key={idx} x={getX(p.index)} y={height - 15} fill="var(--text-muted)" fontSize="9" textAnchor="middle">
            {p.label}
          </text>
        ))}
        {/* Tomorrow standard and promo tags */}
        <text x={tomorrowX} y={height - 15} fill="var(--primary)" fontSize="10" fontWeight="600" textAnchor="middle">
          Tomorrow
        </text>

        {/* Shadow area under Standard line */}
        <path
          d={`${standardPath} L ${tomorrowX} ${height - paddingBottom} L ${paddingLeft} ${height - paddingBottom} Z`}
          fill="url(#grad-standard)"
          opacity="0.1"
        />

        {/* Standard Scenario Path (Purple) */}
        <path
          d={standardPath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Promo Scenario Path (Emerald, Dashed) */}
        <path
          d={promoPath}
          fill="none"
          stroke="var(--accent-emerald)"
          strokeWidth="3.5"
          strokeDasharray="6 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Data points markers */}
        {points.map((p, idx) => {
          const cx = getX(p.index);
          const cy = getY(p.demand);
          return (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={hoveredPoint && hoveredPoint.index === p.index ? "6" : "4"}
              fill="var(--bg-dark)"
              stroke="var(--primary)"
              strokeWidth="2.5"
              style={{ cursor: 'pointer', transition: 'r 0.1s ease' }}
              onMouseEnter={() => setHoveredPoint(p)}
              onMouseLeave={() => setHoveredPoint(null)}
            />
          );
        })}

        {/* Tomorrow Standard Point */}
        <circle
          cx={tomorrowX}
          cy={tomorrowStdY}
          r={hoveredPoint && hoveredPoint.index === standardPoint.index && hoveredPoint.type === 'standard' ? "7" : "5"}
          fill="var(--bg-dark)"
          stroke="var(--primary)"
          strokeWidth="3"
          style={{ cursor: 'pointer', transition: 'r 0.1s ease' }}
          onMouseEnter={() => setHoveredPoint(standardPoint)}
          onMouseLeave={() => setHoveredPoint(null)}
        />

        {/* Tomorrow Promo Point */}
        <circle
          cx={tomorrowX}
          cy={tomorrowPromoY}
          r={hoveredPoint && hoveredPoint.index === promoPoint.index && hoveredPoint.type === 'promo' ? "7" : "5"}
          fill="var(--bg-dark)"
          stroke="var(--accent-emerald)"
          strokeWidth="3"
          style={{ cursor: 'pointer', transition: 'r 0.1s ease' }}
          onMouseEnter={() => setHoveredPoint(promoPoint)}
          onMouseLeave={() => setHoveredPoint(null)}
        />

        {/* Tooltip text rendering in-SVG for stability */}
        {hoveredPoint && (
          <g>
            <rect
              x={getX(hoveredPoint.index) - 60}
              y={getY(hoveredPoint.type === 'promo' ? tomorrowPromo : hoveredPoint.demand) - 38}
              width="120"
              height="28"
              rx="6"
              fill="rgba(10, 10, 15, 0.95)"
              stroke="var(--card-border)"
              strokeWidth="1"
            />
            <text
              x={getX(hoveredPoint.index)}
              y={getY(hoveredPoint.type === 'promo' ? tomorrowPromo : hoveredPoint.demand) - 20}
              fill="var(--text-primary)"
              fontSize="10"
              fontWeight="bold"
              textAnchor="middle"
            >
              {hoveredPoint.type === 'promo' ? 'Promo Demand: ' : hoveredPoint.type === 'standard' ? 'Std Demand: ' : 'Demand: '}
              {Math.round(hoveredPoint.type === 'promo' ? tomorrowPromo : hoveredPoint.type === 'standard' ? tomorrowStandard : hoveredPoint.demand)}
            </text>
          </g>
        )}

        {/* Gradients */}
        <defs>
          <linearGradient id="grad-standard" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      
      {/* Legend */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', marginTop: '0.75rem', fontSize: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'var(--primary)' }}></div>
          <span style={{ color: 'var(--text-secondary)' }}>Standard Forecast</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '3px', border: '2px dashed var(--accent-emerald)', background: 'transparent' }}></div>
          <span style={{ color: 'var(--text-secondary)' }}>Promo Forecast (Scenario)</span>
        </div>
      </div>
    </div>
  );
}

export default function ForecastingView({ forecastData, stores }) {
  const [selectedStore, setSelectedStore] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSku, setSelectedSku] = useState('');

  // Setup default store and category selection when data is ready
  React.useEffect(() => {
    if (stores && stores.length > 0 && !selectedStore) {
      setSelectedStore(stores[0].store_id);
    }
  }, [stores, selectedStore]);

  const predictions = forecastData?.predictions || [];
  
  // Unique categories list
  const categories = useMemo(() => {
    const set = new Set(predictions.map(p => p.category));
    return sortedArray(Array.from(set));
  }, [predictions]);

  // Set default category
  React.useEffect(() => {
    if (categories.length > 0 && !selectedCategory) {
      setSelectedCategory(categories[0]);
    }
  }, [categories, selectedCategory]);

  // Filter SKU options by selected store and category
  const skus = useMemo(() => {
    if (!selectedStore || !selectedCategory) return [];
    return predictions.filter(p => p.store_id === selectedStore && p.category === selectedCategory);
  }, [predictions, selectedStore, selectedCategory]);

  // Set default SKU
  React.useEffect(() => {
    if (skus.length > 0) {
      // If previous sku is not in this new list, set default to the first one
      const exists = skus.some(s => s.sku_id === selectedSku);
      if (!exists) {
        setSelectedSku(skus[0].sku_id);
      }
    } else {
      setSelectedSku('');
    }
  }, [skus, selectedSku]);

  // Fetch forecast item matching selection
  const selectedForecast = useMemo(() => {
    if (!selectedStore || !selectedSku) return null;
    return predictions.find(p => p.store_id === selectedStore && p.sku_id === selectedSku);
  }, [predictions, selectedStore, selectedSku]);

  function sortedArray(arr) {
    return arr.sort((a, b) => a.localeCompare(b));
  }

  // Model statistics
  const metrics = forecastData?.overall_metrics || { mae: 0, rmse: 0, r2: 0 };
  const featureImportances = forecastData?.feature_importances || [];
  const categoryMetrics = forecastData?.category_metrics || [];

  return (
    <div className="fade-in">
      <div className="page-title-section">
        <div>
          <h1>Demand Forecasting</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Machine learning SKU-level predictions & scenarios built on regression engines
          </p>
        </div>
        
        {/* Model Evaluation Summary Badge */}
        <div className="glass-card" style={{ padding: '0.5rem 1rem', display: 'flex', gap: '1.5rem', borderRadius: '12px' }}>
          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>MAE</div>
            <div style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--accent-teal)' }}>{metrics.mae}</div>
          </div>
          <div style={{ borderLeft: '1px solid var(--card-border)', paddingLeft: '1.5rem' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>RMSE</div>
            <div style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--accent-yellow)' }}>{metrics.rmse}</div>
          </div>
          <div style={{ borderLeft: '1px solid var(--card-border)', paddingLeft: '1.5rem' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>R-Squared</div>
            <div style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{metrics.r2}</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Forecasting Selector & Display */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <h2>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)' }}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            SKU Predictor
          </h2>
          
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>Dark Store</label>
              <select value={selectedStore} onChange={(e) => setSelectedStore(e.target.value)}>
                {stores.map(s => (
                  <option key={s.store_id} value={s.store_id}>{s.store_name}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>Category</label>
              <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>SKU Product</label>
              <select value={selectedSku} onChange={(e) => setSelectedSku(e.target.value)}>
                {skus.map(s => (
                  <option key={s.sku_id} value={s.sku_id}>{s.product_name}</option>
                ))}
              </select>
            </div>
          </div>

          {selectedForecast ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flexGrow: 1, justifyContent: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: 'rgba(255,255,255,0.01)', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Price per unit</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>${selectedForecast.price.toFixed(2)}</div>
                </div>
                <div style={{ borderLeft: '1px solid var(--card-border)', paddingLeft: '1.5rem', flex: 1, margin: '0 1.5rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Standard Forecast Demand</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--primary)' }}>
                    {selectedForecast.predicted_demand} units
                  </div>
                </div>
                <div style={{ borderLeft: '1px solid var(--card-border)', paddingLeft: '1.5rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Promo Scenario Forecast</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-emerald)' }}>
                    {selectedForecast.promo_predicted_demand} units
                  </div>
                </div>
              </div>
              
              <DemandForecastChart 
                history={selectedForecast.history} 
                tomorrowStandard={selectedForecast.predicted_demand} 
                tomorrowPromo={selectedForecast.promo_predicted_demand}
              />
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
              Select store and SKU to generate demand forecasts
            </div>
          )}
        </div>

        {/* Feature Importance Panel */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h2>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-emerald)' }}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            Model Insights (Feature Importances)
          </h2>
          
          <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {featureImportances.map((item, idx) => {
              // Convert feature keys to readable names
              const featureNames = {
                'is_weekend': 'Is Weekend Flag',
                'temperature': 'Temperature (Weather)',
                'promotion_active': 'Promotion Active',
                'day_of_week': 'Day of Week Seasonality',
                'store_encoded': 'Store Location Profile',
                'category_encoded': 'SKU Category Profile',
                'price': 'Item Price Sensitivity',
                'demand_lag_1': 'Demand Lag (t-1)',
                'demand_lag_2': 'Demand Lag (t-2)',
                'demand_lag_7': 'Weekly Demand Lag (t-7)',
                'demand_roll_mean_3': 'Rolling 3d Demand Average'
              };
              
              const readableName = featureNames[item.feature] || item.feature;
              
              return (
                <div key={idx} className="feature-row">
                  <div className="feature-label-wrapper">
                    <span className="feature-name">{readableName}</span>
                    <span className="feature-value">{Math.round(item.importance * 100)}%</span>
                  </div>
                  <div className="feature-bar-bg">
                    <div 
                      className="feature-bar-fill" 
                      style={{ 
                        width: `${item.importance * 100}%`,
                        background: idx === 0 ? 'linear-gradient(90deg, var(--accent-emerald), var(--primary))' : 'var(--primary)'
                      }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Level Forecasting Metrics */}
      <div className="glass-card" style={{ marginTop: '1.5rem' }}>
        <h2>
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-yellow)' }}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          Error Metrics Breakdown by Category
        </h2>
        
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Mean Absolute Error (MAE)</th>
                <th>Root Mean Squared Error (RMSE)</th>
                <th>R-Squared Accuracy</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {categoryMetrics.map((row, idx) => {
                let statusBadge = <span className="badge success">High Accuracy</span>;
                if (row.r2 < 0.3) {
                  statusBadge = <span className="badge danger">Volatile Demand</span>;
                } else if (row.r2 < 0.45) {
                  statusBadge = <span className="badge warning">Moderate Accuracy</span>;
                }
                
                return (
                  <tr key={idx}>
                    <td style={{ fontWeight: '600' }}>{row.category}</td>
                    <td>{row.mae} units</td>
                    <td>{row.rmse} units</td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 'bold' }}>{row.r2}</td>
                    <td>{statusBadge}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
