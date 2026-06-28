import os
import sqlite3
import json
from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List

DB_PATH = os.path.join(os.path.dirname(__file__), "spixo.db")
FORECAST_PATH = os.path.join(os.path.dirname(__file__), "forecast_results.json")

app = FastAPI(title="Spixo Backend API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SQLQuery(BaseModel):
    query: str

class ReallocationRequest(BaseModel):
    from_store_id: str
    to_store_id: str
    sku_id: str
    quantity: int

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

@app.get("/")
def read_root():
    return {"message": "Welcome to the Spixo Instant Grocery Delivery Platform API"}

@app.get("/api/kpis")
def get_global_kpis():
    if not os.path.exists(DB_PATH):
        raise HTTPException(status_code=404, detail="Database not found. Please run simulator first.")
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Get overall order performance stats for the last 14 days
        cursor.execute("""
        SELECT 
            COUNT(*) as total_orders,
            SUM(CASE WHEN fulfillment_status = 'fulfilled' THEN 1 ELSE 0 END) as fulfilled_count,
            SUM(CASE WHEN fulfillment_status = 'delayed' THEN 1 ELSE 0 END) as delayed_count,
            SUM(CASE WHEN fulfillment_status = 'stockout' THEN 1 ELSE 0 END) as stockout_count,
            AVG(delivery_time_mins) as avg_delivery_time
        FROM orders;
        """)
        row = cursor.fetchone()
        
        total = row["total_orders"] or 1
        fulfilled = row["fulfilled_count"] or 0
        delayed = row["delayed_count"] or 0
        stockout = row["stockout_count"] or 0
        avg_time = row["avg_delivery_time"] or 0
        
        fulfillment_rate = ((fulfilled + delayed) / total) * 100
        stockout_rate = (stockout / total) * 100
        on_time_rate = (fulfilled / (fulfilled + delayed) * 100) if (fulfilled + delayed) > 0 else 0
        
        # Get hourly order distribution (peak patterns)
        cursor.execute("""
        SELECT 
            strftime('%H', timestamp) as hour,
            COUNT(*) as order_count
        FROM orders
        GROUP BY hour
        ORDER BY hour;
        """)
        hourly_data = [dict(r) for r in cursor.fetchall()]
        
        # Daily KPI trends for the last 14 days
        cursor.execute("""
        SELECT 
            date(timestamp) as day_date,
            COUNT(*) as total,
            SUM(CASE WHEN fulfillment_status = 'fulfilled' THEN 1 ELSE 0 END) as fulfilled,
            SUM(CASE WHEN fulfillment_status = 'delayed' THEN 1 ELSE 0 END) as delayed,
            SUM(CASE WHEN fulfillment_status = 'stockout' THEN 1 ELSE 0 END) as stockout,
            AVG(delivery_time_mins) as avg_time
        FROM orders
        GROUP BY day_date
        ORDER BY day_date;
        """)
        daily_trends = []
        for r in cursor.fetchall():
            d_total = r["total"] or 1
            d_ful = r["fulfilled"] or 0
            d_del = r["delayed"] or 0
            d_stk = r["stockout"] or 0
            
            daily_trends.append({
                "date": r["day_date"],
                "total_orders": d_total,
                "fulfillment_rate": round(((d_ful + d_del) / d_total) * 100, 2),
                "stockout_rate": round((d_stk / d_total) * 100, 2),
                "avg_delivery_time": round(r["avg_time"] or 0, 1)
            })
            
        # Top selling items
        cursor.execute("""
        SELECT 
            o.sku_id,
            s.product_name,
            s.category,
            SUM(o.quantity) as total_qty,
            SUM(o.quantity * o.price_per_unit) as total_sales
        FROM orders o
        JOIN skus s ON o.sku_id = s.sku_id
        WHERE o.fulfillment_status != 'stockout'
        GROUP BY o.sku_id, s.product_name, s.category
        ORDER BY total_qty DESC
        LIMIT 5;
        """)
        top_sellers = [dict(r) for r in cursor.fetchall()]
        
        return {
            "summary": {
                "total_orders": total,
                "fulfillment_rate": round(fulfillment_rate, 2),
                "stockout_rate": round(stockout_rate, 2),
                "on_time_rate": round(on_time_rate, 2),
                "avg_delivery_time": round(avg_time, 1)
            },
            "hourly_distribution": hourly_data,
            "daily_trends": daily_trends,
            "top_sellers": top_sellers
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

@app.get("/api/stores")
def get_stores_overview():
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Load all stores
        cursor.execute("SELECT * FROM stores;")
        stores = [dict(r) for r in cursor.fetchall()]
        
        # Add dynamic store status (kpis, reorder counts)
        stores_data = []
        for s in stores:
            store_id = s["store_id"]
            
            # Stockout rate in this store
            cursor.execute("""
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN fulfillment_status = 'stockout' THEN 1 ELSE 0 END) as stockouts,
                AVG(delivery_time_mins) as avg_time
            FROM orders
            WHERE store_id = ?;
            """, (store_id,))
            perf = cursor.fetchone()
            p_total = perf["total"] or 1
            p_stk = perf["stockouts"] or 0
            p_time = perf["avg_time"] or 0
            
            # Count inventory levels
            cursor.execute("""
            SELECT 
                COUNT(CASE WHEN stock_level = 0 THEN 1 END) as out_of_stock,
                COUNT(CASE WHEN stock_level <= reorder_point AND stock_level > 0 THEN 1 END) as low_stock
            FROM inventory
            WHERE store_id = ?;
            """, (store_id,))
            inv_stats = cursor.fetchone()
            
            stores_data.append({
                **s,
                "stockout_rate": round((p_stk / p_total) * 100, 2),
                "avg_delivery_time": round(p_time, 1),
                "out_of_stock_count": inv_stats["out_of_stock"] or 0,
                "low_stock_count": inv_stats["low_stock"] or 0
            })
            
        return stores_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

@app.get("/api/inventory/{store_id}")
def get_store_inventory(store_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
        SELECT 
            i.sku_id,
            s.product_name,
            s.category,
            s.price,
            s.unit,
            i.stock_level,
            i.reorder_point,
            i.safety_stock
        FROM inventory i
        JOIN skus s ON i.sku_id = s.sku_id
        WHERE i.store_id = ?
        ORDER BY s.category, s.product_name;
        """, (store_id,))
        inventory = []
        for r in cursor.fetchall():
            stock = r["stock_level"]
            reorder = r["reorder_point"]
            
            if stock == 0:
                status = "Out of Stock"
            elif stock <= reorder:
                status = "Low Stock"
            else:
                status = "In Stock"
                
            inventory.append({
                **dict(r),
                "status": status
            })
        return inventory
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

@app.get("/api/forecast")
def get_forecast():
    if not os.path.exists(FORECAST_PATH):
        # If forecasting hasn't run yet, let's trigger it or return an error
        # In a real environment, we'd trigger the script
        try:
            from forecasting import train_forecasting_model
            train_forecasting_model()
        except Exception as e:
            # If pandas/sklearn is building and not available yet, let's check
            raise HTTPException(
                status_code=503, 
                detail=f"Forecasting results not ready. The ML packages are still installing or training is failing: {e}"
            )
            
    try:
        with open(FORECAST_PATH, "r") as f:
            data = json.load(f)
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/query")
def execute_sql_query(payload: SQLQuery):
    query = payload.query.strip()
    
    # Simple safety check: prevent schema destruction of metadata or internal SQLite tables
    # though it's just a local scratch database, we want to prevent locks.
    lower_query = query.lower()
    if "sqlite_master" in lower_query or "sqlite_temp_master" in lower_query:
        raise HTTPException(status_code=403, detail="Access to system schemas is restricted.")
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute(query)
        
        # Check if query is a SELECT
        if lower_query.startswith("select"):
            rows = cursor.fetchall()
            if not rows:
                return {"columns": [], "rows": [], "row_count": 0}
                
            columns = list(rows[0].keys())
            results = [dict(row) for row in rows]
            
            return {
                "columns": columns,
                "rows": results[:200], # Cap display row size to 200
                "row_count": len(results),
                "message": f"Successfully returned {min(200, len(results))} of {len(results)} rows."
            }
        else:
            conn.commit()
            return {
                "columns": [],
                "rows": [],
                "row_count": cursor.rowcount,
                "message": f"Query executed successfully. Rows affected: {cursor.rowcount}"
            }
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()

@app.post("/api/reallocate")
def reallocate_inventory(payload: ReallocationRequest):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Check source inventory
        cursor.execute("""
        SELECT stock_level FROM inventory WHERE store_id = ? AND sku_id = ?;
        """, (payload.from_store_id, payload.sku_id))
        source_row = cursor.fetchone()
        
        if not source_row:
            raise HTTPException(status_code=404, detail="Source store inventory record not found.")
            
        source_stock = source_row["stock_level"]
        if source_stock < payload.quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient inventory at source store. Available: {source_stock}")
            
        # Check target store inventory
        cursor.execute("""
        SELECT stock_level FROM inventory WHERE store_id = ? AND sku_id = ?;
        """, (payload.to_store_id, payload.sku_id))
        target_row = cursor.fetchone()
        
        if not target_row:
            raise HTTPException(status_code=404, detail="Target store inventory record not found.")
            
        # Perform reallocation transaction
        cursor.execute("""
        UPDATE inventory 
        SET stock_level = stock_level - ?
        WHERE store_id = ? AND sku_id = ?;
        """, (payload.quantity, payload.from_store_id, payload.sku_id))
        
        cursor.execute("""
        UPDATE inventory 
        SET stock_level = stock_level + ?
        WHERE store_id = ? AND sku_id = ?;
        """, (payload.quantity, payload.to_store_id, payload.sku_id))
        
        conn.commit()
        
        return {
            "success": True,
            "message": f"Reallocated {payload.quantity} units of SKU {payload.sku_id} from {payload.from_store_id} to {payload.to_store_id}."
        }
    except Exception as e:
        conn.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()
