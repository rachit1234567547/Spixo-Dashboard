import React from 'react';

// Inline SVG Icons to prevent dependency issues and load instantly
const ClockIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
);

const PackageXIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/><line x1="17" y1="13.5" x2="22" y2="18.5"/><line x1="22" y1="13.5" x2="17" y2="18.5"/></svg>
);

const CheckCircleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
);

const ShoppingBagIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
);

export default function KPICards({ data }) {
  const { total_orders, fulfillment_rate, stockout_rate, avg_delivery_time, on_time_rate } = data || {
    total_orders: 0,
    fulfillment_rate: 0,
    stockout_rate: 0,
    avg_delivery_time: 0,
    on_time_rate: 0
  };

  return (
    <div className="grid-3">
      {/* Average Delivery Time Card */}
      <div className="glass-card kpi-card cyan fade-in">
        <div className="kpi-header">
          <span className="kpi-title">Avg Delivery Time</span>
          <div className="kpi-icon-wrapper text-cyan" style={{ color: 'var(--accent-cyan)' }}>
            <ClockIcon />
          </div>
        </div>
        <div>
          <div className="kpi-value">{avg_delivery_time}m</div>
          <div className="kpi-meta">
            Target: <span className="trend-up">&lt; 20 mins</span> limit
          </div>
        </div>
      </div>

      {/* Stockout Rate Card */}
      <div className={`glass-card kpi-card ${stockout_rate > 5 ? 'pink' : 'green'} fade-in`} style={{ animationDelay: '0.1s' }}>
        <div className="kpi-header">
          <span className="kpi-title">Stockout Rate</span>
          <div className="kpi-icon-wrapper" style={{ color: stockout_rate > 5 ? 'var(--accent-red)' : 'var(--accent-green)' }}>
            <PackageXIcon />
          </div>
        </div>
        <div>
          <div className="kpi-value">{stockout_rate}%</div>
          <div className="kpi-meta">
            {stockout_rate > 5 ? (
              <span className="trend-down">High Stockout Alerts Active</span>
            ) : (
              <span className="trend-up">Within healthy thresholds (&lt;5%)</span>
            )}
          </div>
        </div>
      </div>

      {/* Fulfillment Rate Card */}
      <div className="glass-card kpi-card green fade-in" style={{ animationDelay: '0.2s' }}>
        <div className="kpi-header">
          <span className="kpi-title">Fulfillment Rate</span>
          <div className="kpi-icon-wrapper" style={{ color: 'var(--accent-green)' }}>
            <CheckCircleIcon />
          </div>
        </div>
        <div>
          <div className="kpi-value">{fulfillment_rate}%</div>
          <div className="kpi-meta">
            On-time Dispatch: <span className="trend-up">{on_time_rate}%</span>
          </div>
        </div>
      </div>

      {/* Total Orders Card */}
      <div className="glass-card kpi-card yellow fade-in" style={{ animationDelay: '0.3s' }}>
        <div className="kpi-header">
          <span className="kpi-title">Total Placed Orders (14d)</span>
          <div className="kpi-icon-wrapper" style={{ color: 'var(--accent-yellow)' }}>
            <ShoppingBagIcon />
          </div>
        </div>
        <div>
          <div className="kpi-value">{total_orders.toLocaleString()}</div>
          <div className="kpi-meta">
            Across <span style={{ color: 'var(--text-primary)', fontWeight: '600' }}>5 active Dark-Stores</span>
          </div>
        </div>
      </div>
    </div>
  );
}
