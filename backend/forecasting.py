import os
import sqlite3
import json
import math
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), "spixo.db")
RESULTS_PATH = os.path.join(os.path.dirname(__file__), "forecast_results.json")

class PurePythonLinearRegression:
    def __init__(self, lr=0.1, epochs=150):
        self.lr = lr
        self.epochs = epochs
        self.weights = None
        self.bias = 0.0
        self.mins = None
        self.ranges = None

    def fit(self, X, y):
        # X: list of lists of floats, y: list of floats
        n_samples = len(X)
        n_features = len(X[0])
        self.weights = [0.0] * n_features
        self.bias = 0.0

        # Calculate mins and ranges for min-max scaling
        self.mins = [min(row[j] for row in X) for j in range(n_features)]
        maxs = [max(row[j] for row in X) for j in range(n_features)]
        self.ranges = [maxs[j] - self.mins[j] if maxs[j] != self.mins[j] else 1.0 for j in range(n_features)]

        # Scale features
        X_scaled = []
        for row in X:
            X_scaled.append([(row[j] - self.mins[j]) / self.ranges[j] for j in range(n_features)])

        # Batch Gradient Descent
        for epoch in range(self.epochs):
            dw = [0.0] * n_features
            db = 0.0
            for i in range(n_samples):
                xi = X_scaled[i]
                yi = y[i]
                y_pred = sum(xi[j] * self.weights[j] for j in range(n_features)) + self.bias
                error = y_pred - yi
                
                for j in range(n_features):
                    dw[j] += error * xi[j]
                db += error

            # Gradient update
            for j in range(n_features):
                self.weights[j] -= (self.lr * dw[j]) / n_samples
            self.bias -= (self.lr * db) / n_samples

    def predict(self, X):
        n_features = len(self.weights)
        predictions = []
        for row in X:
            # Scale
            scaled_row = [(row[j] - self.mins[j]) / self.ranges[j] for j in range(n_features)]
            y_pred = sum(scaled_row[j] * self.weights[j] for j in range(n_features)) + self.bias
            predictions.append(max(0.0, y_pred)) # demand cannot be negative
        return predictions

def load_data_from_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("""
    SELECT 
        hd.date,
        hd.store_id,
        hd.sku_id,
        hd.actual_demand,
        hd.is_weekend,
        hd.temperature,
        hd.promotion_active,
        s.product_name,
        s.category,
        s.price
    FROM historical_demand hd
    JOIN skus s ON hd.sku_id = s.sku_id
    ORDER BY hd.store_id, hd.sku_id, hd.date;
    """)
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def train_forecasting_model():
    print("Loading data from database...")
    data = load_data_from_db()
    if not data:
        print("No historical data found in database. Run simulator first!")
        return

    # Group records by (store_id, sku_id) to calculate lags and rolling averages
    print("Grouping and computing time-series lag features...")
    groups = {}
    for r in data:
        key = (r['store_id'], r['sku_id'])
        if key not in groups:
            groups[key] = []
        groups[key].append(r)

    processed_records = []
    
    # Calculate median demand overall to handle fallback default lags
    all_demands = [r['actual_demand'] for r in data]
    all_demands.sort()
    median_demand = all_demands[len(all_demands) // 2] if all_demands else 0

    for key, group_rows in groups.items():
        # Sort by date just to be absolutely sure
        group_rows = sorted(group_rows, key=lambda x: x['date'])
        
        # Historical list of demands for this group
        demands = [r['actual_demand'] for r in group_rows]
        
        for i, row in enumerate(group_rows):
            # Compute lags with safe boundaries
            row['demand_lag_1'] = float(demands[i - 1] if i >= 1 else median_demand)
            row['demand_lag_2'] = float(demands[i - 2] if i >= 2 else median_demand)
            row['demand_lag_7'] = float(demands[i - 7] if i >= 7 else median_demand)
            
            # 3-day rolling mean of historical demand (shifted by 1)
            if i >= 3:
                row['demand_roll_mean_3'] = float(sum(demands[i-3:i]) / 3.0)
            elif i >= 1:
                row['demand_roll_mean_3'] = float(sum(demands[0:i]) / i)
            else:
                row['demand_roll_mean_3'] = float(median_demand)
                
            # Date components
            dt = datetime.strptime(row['date'], "%Y-%m-%d")
            row['day_of_week'] = float(dt.weekday())
            row['month'] = float(dt.month)
            
            processed_records.append(row)

    # Encode categorical columns
    store_ids = sorted(list(set(r['store_id'] for r in processed_records)))
    categories = sorted(list(set(r['category'] for r in processed_records)))
    
    store_mapping = {sid: float(idx) for idx, sid in enumerate(store_ids)}
    category_mapping = {cat: float(idx) for idx, cat in enumerate(categories)}

    for r in processed_records:
        r['store_encoded'] = store_mapping[r['store_id']]
        r['category_encoded'] = category_mapping[r['category']]

    # Prepare features and target
    feature_cols = [
        'is_weekend', 'temperature', 'promotion_active', 'day_of_week', 
        'store_encoded', 'category_encoded', 'price',
        'demand_lag_1', 'demand_lag_2', 'demand_lag_7', 'demand_roll_mean_3'
    ]
    
    X = []
    y = []
    for r in processed_records:
        X.append([float(r[col]) for col in feature_cols])
        y.append(float(r['actual_demand']))

    # Split into train (first 80 days) and test (last 10 days)
    # Determine split boundary by sorting unique dates
    dates = sorted(list(set(r['date'] for r in processed_records)))
    if len(dates) < 15:
        print("Not enough days of data to perform train-test split.")
        return
        
    split_date_str = dates[-11] # Last 10 days are test set
    
    X_train, y_train = [], []
    X_test, y_test = [], []
    test_records = []
    
    for idx, r in enumerate(processed_records):
        features = X[idx]
        target = y[idx]
        if r['date'] <= split_date_str:
            X_train.append(features)
            y_train.append(target)
        else:
            X_test.append(features)
            y_test.append(target)
            test_records.append(r)

    print(f"Training PurePythonLinearRegression (Train size: {len(X_train)}, Test size: {len(X_test)})...")
    model = PurePythonLinearRegression(lr=0.1, epochs=150)
    model.fit(X_train, y_train)

    # Evaluate on test set
    y_pred = model.predict(X_test)
    
    # Calculate MAE, RMSE, R2
    mae = sum(abs(act - prd) for act, prd in zip(y_test, y_pred)) / len(y_test)
    mse = sum((act - prd) ** 2 for act, prd in zip(y_test, y_pred)) / len(y_test)
    rmse = math.sqrt(mse)
    
    y_test_mean = sum(y_test) / len(y_test)
    ss_tot = sum((act - y_test_mean) ** 2 for act in y_test)
    ss_res = sum((act - prd) ** 2 for act, prd in zip(y_test, y_pred))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot != 0 else 0.0

    print(f"Model Evaluation -> MAE: {mae:.2f}, RMSE: {rmse:.2f}, R2: {r2:.4f}")

    # Retrain on full dataset
    print("Re-fitting model on full dataset...")
    final_model = PurePythonLinearRegression(lr=0.1, epochs=150)
    final_model.fit(X, y)

    # Calculate Feature Importances (Standardized Coefficients)
    # Importances = |weight_j| * std(X_j)
    importances = []
    for j in range(len(feature_cols)):
        col_values = [row[j] for row in X]
        mean_val = sum(col_values) / len(col_values)
        variance_val = sum((val - mean_val) ** 2 for val in col_values) / len(col_values)
        std_val = math.sqrt(variance_val)
        
        importance = abs(final_model.weights[j]) * std_val
        importances.append(importance)
        
    sum_importances = sum(importances) or 1.0
    feature_importance_list = [
        {"feature": name, "importance": float(imp / sum_importances)}
        for name, imp in zip(feature_cols, importances)
    ]
    feature_importance_list = sorted(feature_importance_list, key=lambda x: x["importance"], reverse=True)

    # Evaluate Category Metrics
    category_test_data = {}
    for r, act, prd in zip(test_records, y_test, y_pred):
        cat = r['category']
        if cat not in category_test_data:
            category_test_data[cat] = {"actuals": [], "predictions": []}
        category_test_data[cat]["actuals"].append(act)
        category_test_data[cat]["predictions"].append(prd)
        
    category_metrics = []
    for cat, val in category_test_data.items():
        acts = val["actuals"]
        prds = val["predictions"]
        cat_mae = sum(abs(a - p) for a, p in zip(acts, prds)) / len(acts)
        cat_mse = sum((a - p) ** 2 for a, p in zip(acts, prds)) / len(acts)
        cat_rmse = math.sqrt(cat_mse)
        
        acts_mean = sum(acts) / len(acts)
        s_tot = sum((a - acts_mean) ** 2 for a in acts)
        s_res = sum((a - p) ** 2 for a, p in zip(acts, prds))
        cat_r2 = 1.0 - (s_res / s_tot) if s_tot != 0 else 0.0
        
        category_metrics.append({
            "category": cat,
            "mae": round(cat_mae, 2),
            "rmse": round(cat_rmse, 2),
            "r2": round(max(0.0, cat_r2), 4)
        })

    # Generate Tomorrow's Predictions (Day 91)
    print("Generating next-day forecasts...")
    max_date_str = dates[-1]
    
    # Get last date records (Day 90 data) to extract lags
    last_date_records = [r for r in processed_records if r['date'] == max_date_str]
    
    # Tomorrow's details
    max_dt = datetime.strptime(max_date_str, "%Y-%m-%d")
    tomorrow_dt = max_dt + timedelta(days=1)
    tomorrow_date_str = tomorrow_dt.strftime("%Y-%m-%d")
    tomorrow_is_weekend = 1.0 if tomorrow_dt.weekday() in (4, 5, 6) else 0.0
    tomorrow_day_of_week = float(tomorrow_dt.weekday())
    tomorrow_temp = 78.0 # Standard temperature prediction
    
    predictions_list = []
    
    for r in last_date_records:
        store_id = r['store_id']
        sku_id = r['sku_id']
        
        # Lags for tomorrow are current values of today (Day 90)
        lag_1 = float(r['actual_demand'])
        lag_2 = r['demand_lag_1']
        lag_7 = r['demand_lag_7'] # technically demand from 6 days ago relative to today
        
        # Retrieve actual group history to get a precise rolling average for tomorrow
        hist_group = groups[(store_id, sku_id)]
        hist_demands = [item['actual_demand'] for item in hist_group]
        
        # Last 3 days are Day 90, 89, 88
        roll_3 = float(sum(hist_demands[-3:]) / 3.0) if len(hist_demands) >= 3 else lag_1
        
        # Historical points for display (last 10 days)
        history_points = hist_group[-10:]
        history_data = [
            {"date": p['date'], "demand": int(p['actual_demand'])} 
            for p in history_points
        ]
        
        # Scenario A: Standard (No Promo)
        feat_no_promo = [
            tomorrow_is_weekend, tomorrow_temp, 0.0, tomorrow_day_of_week,
            r['store_encoded'], r['category_encoded'], float(r['price']),
            lag_1, lag_2, lag_7, roll_3
        ]
        
        # Scenario B: Promo Active
        feat_promo = [
            tomorrow_is_weekend, tomorrow_temp + 5.0, 1.0, tomorrow_day_of_week,
            r['store_encoded'], r['category_encoded'], float(r['price']),
            lag_1, lag_2, lag_7, roll_3
        ]
        
        pred_no_promo = final_model.predict([feat_no_promo])[0]
        pred_promo = final_model.predict([feat_promo])[0]
        
        predictions_list.append({
            "store_id": store_id,
            "sku_id": sku_id,
            "product_name": r['product_name'],
            "category": r['category'],
            "price": float(r['price']),
            "history": history_data,
            "forecast_date": tomorrow_date_str,
            "predicted_demand": round(pred_no_promo, 2),
            "promo_predicted_demand": round(pred_promo, 2)
        })

    # Output payload
    output_payload = {
        "overall_metrics": {
            "mae": round(mae, 2),
            "rmse": round(rmse, 2),
            "r2": round(r2, 4)
        },
        "feature_importances": feature_importance_list,
        "category_metrics": category_metrics,
        "predictions": predictions_list
    }

    with open(RESULTS_PATH, "w") as f:
        json.dump(output_payload, f, indent=4)
        
    print(f"Pure-Python Forecasting complete. Results saved to {RESULTS_PATH}")

if __name__ == "__main__":
    train_forecasting_model()
