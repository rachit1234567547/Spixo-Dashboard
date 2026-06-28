import os
import sqlite3
import random
from datetime import datetime, timedelta
import math

DB_PATH = os.path.join(os.path.dirname(__file__), "spixo.db")

STORES = [
    {"store_id": "DS_DOWNTOWN", "store_name": "DarkStore Downtown", "location": "102 Broadway St, Metro Centre", "capacity_sqft": 4000, "operating_hours": "06:00 - 23:00"},
    {"store_id": "DS_WEST_END", "store_name": "DarkStore West End", "location": "452 Sentinel Ave, West End", "capacity_sqft": 3500, "operating_hours": "06:00 - 23:00"},
    {"store_id": "DS_NORTHSIDE", "store_name": "DarkStore Northside", "location": "880 High Park Rd, Northside", "capacity_sqft": 5000, "operating_hours": "05:00 - 00:00"},
    {"store_id": "DS_SOUTH_BEACH", "store_name": "DarkStore South Beach", "location": "12 Marina Dr, South Beach", "capacity_sqft": 3000, "operating_hours": "07:00 - 22:00"},
    {"store_id": "DS_METRO_HUB", "store_name": "DarkStore Metro Hub", "location": "77 Grand Terminal Pl, Central", "capacity_sqft": 6000, "operating_hours": "00:00 - 24:00"}
]

SKU_CATEGORIES = {
    "Fresh Produce": [
        ("Bananas (Organic)", 1.99, "lb"),
        ("Strawberries (1lb)", 3.99, "pack"),
        ("Avocados (Bag of 4)", 4.49, "bag"),
        ("Organic Baby Spinach (5oz)", 3.29, "clamshell"),
        ("Roma Tomatoes", 2.49, "lb"),
        ("Russet Potatoes (5lb)", 4.99, "bag"),
        ("Honeycrisp Apples", 2.99, "lb"),
        ("Blueberries (6oz)", 2.99, "pack")
    ],
    "Dairy & Eggs": [
        ("Whole Milk (1 gal)", 4.29, "gallon"),
        ("Unsalted Butter (1lb)", 4.79, "pack"),
        ("Cheddar Cheese (8oz)", 3.89, "pack"),
        ("Greek Yogurt (32oz)", 5.49, "tub"),
        ("Large Brown Eggs (12ct)", 3.99, "carton"),
        ("Sour Cream (16oz)", 2.49, "tub"),
        ("Oat Milk Creamer (32oz)", 4.99, "bottle"),
        ("Heavy Whipping Cream (16oz)", 3.19, "carton")
    ],
    "Bakery": [
        ("Sliced Sourdough Bread", 3.99, "loaf"),
        ("Butter Croissants (4ct)", 4.49, "pack"),
        ("Flour Tortillas (8ct)", 2.29, "pack"),
        ("Plain Bagels (6ct)", 3.79, "pack"),
        ("Blueberry Muffins (4ct)", 4.99, "pack")
    ],
    "Beverages": [
        ("Cola Soda (12ct)", 6.99, "pack"),
        ("100% Orange Juice (52oz)", 4.99, "bottle"),
        ("Organic Oat Milk (64oz)", 3.99, "carton"),
        ("Sparkling Water (8ct)", 4.49, "pack"),
        ("Energy Drink (16oz)", 2.79, "can"),
        ("Medium Roast Coffee Beans (12oz)", 9.99, "bag"),
        ("Green Tea (20 bags)", 3.49, "box")
    ],
    "Snacks": [
        ("Potato Chips (Classic)", 3.99, "bag"),
        ("Milk Chocolate Bar", 1.89, "bar"),
        ("Microwave Popcorn (3ct)", 2.99, "box"),
        ("Granola Chocolate Chip Bars (6ct)", 3.49, "box"),
        ("Gummy Bears (8oz)", 2.49, "bag"),
        ("Salted Pretzels (16oz)", 3.29, "bag")
    ],
    "Frozen": [
        ("Frozen Pepperoni Pizza", 6.99, "box"),
        ("Vanilla Ice Cream Pint", 4.99, "tub"),
        ("Frozen Mixed Vegetables (12oz)", 1.99, "bag"),
        ("Chicken Breast Nuggets (24oz)", 7.49, "bag"),
        ("Frozen Waffles (10ct)", 2.99, "box")
    ],
    "Pantry": [
        ("Spaghetti Pasta (16oz)", 1.49, "box"),
        ("Extra Virgin Olive Oil (16.9oz)", 8.99, "bottle"),
        ("Jasmine Rice (5lb)", 6.49, "bag"),
        ("Marinara Pasta Sauce (24oz)", 2.99, "jar"),
        ("Creamy Peanut Butter (16oz)", 3.49, "jar"),
        ("Raw Clover Honey (12oz)", 4.99, "bottle")
    ],
    "Household & Care": [
        ("Paper Towels (6 rolls)", 8.49, "pack"),
        ("Liquid Hand Soap (11.25oz)", 2.29, "bottle"),
        ("Dishwashing Liquid (24oz)", 3.79, "bottle"),
        ("Lavender Laundry Detergent (92oz)", 12.99, "bottle"),
        ("2-Ply Facial Tissues (3ct)", 4.99, "pack")
    ]
}

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Enable foreign keys
    cursor.execute("PRAGMA foreign_keys = ON;")
    
    # Create tables
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS stores (
        store_id TEXT PRIMARY KEY,
        store_name TEXT NOT NULL,
        location TEXT NOT NULL,
        capacity_sqft INTEGER NOT NULL,
        operating_hours TEXT NOT NULL
    );
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS skus (
        sku_id TEXT PRIMARY KEY,
        product_name TEXT NOT NULL,
        category TEXT NOT NULL,
        price REAL NOT NULL,
        unit TEXT NOT NULL
    );
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS inventory (
        store_id TEXT,
        sku_id TEXT,
        stock_level INTEGER NOT NULL,
        reorder_point INTEGER NOT NULL,
        safety_stock INTEGER NOT NULL,
        PRIMARY KEY (store_id, sku_id),
        FOREIGN KEY (store_id) REFERENCES stores(store_id),
        FOREIGN KEY (sku_id) REFERENCES skus(sku_id)
    );
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS orders (
        order_id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        store_id TEXT NOT NULL,
        sku_id TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        price_per_unit REAL NOT NULL,
        delivery_time_mins INTEGER,
        fulfillment_status TEXT NOT NULL, -- 'fulfilled', 'stockout', 'delayed'
        driver_id TEXT,
        FOREIGN KEY (store_id) REFERENCES stores(store_id),
        FOREIGN KEY (sku_id) REFERENCES skus(sku_id)
    );
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS historical_demand (
        date TEXT,
        store_id TEXT,
        sku_id TEXT,
        actual_demand INTEGER NOT NULL,
        is_weekend INTEGER NOT NULL,
        temperature REAL NOT NULL,
        promotion_active INTEGER NOT NULL,
        PRIMARY KEY (date, store_id, sku_id),
        FOREIGN KEY (store_id) REFERENCES stores(store_id),
        FOREIGN KEY (sku_id) REFERENCES skus(sku_id)
    );
    """)
    
    conn.commit()
    conn.close()

def generate_static_data():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Insert Stores
    for store in STORES:
        cursor.execute("""
        INSERT OR REPLACE INTO stores (store_id, store_name, location, capacity_sqft, operating_hours)
        VALUES (?, ?, ?, ?, ?)
        """, (store["store_id"], store["store_name"], store["location"], store["capacity_sqft"], store["operating_hours"]))
        
    # Insert SKUs
    sku_counter = 1
    skus_list = []
    for category, products in SKU_CATEGORIES.items():
        for product_name, price, unit in products:
            sku_id = f"SKU_{sku_counter:03d}"
            cursor.execute("""
            INSERT OR REPLACE INTO skus (sku_id, product_name, category, price, unit)
            VALUES (?, ?, ?, ?, ?)
            """, (sku_id, product_name, category, price, unit))
            skus_list.append((sku_id, category, price))
            sku_counter += 1
            
    conn.commit()
    conn.close()
    return skus_list

def generate_historical_demand_and_orders(skus_list, days=90):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Clean previous data to regenerate cleanly
    cursor.execute("DELETE FROM orders;")
    cursor.execute("DELETE FROM historical_demand;")
    cursor.execute("DELETE FROM inventory;")
    
    end_date = datetime.now()
    start_date = end_date - timedelta(days=days)
    
    # Store-specific multipliers to simulate store preferences
    # e.g. South Beach buys more fresh produce and beverages, Northside buys more household/bakery
    store_preferences = {
        "DS_DOWNTOWN": {"Fresh Produce": 1.1, "Dairy & Eggs": 1.0, "Bakery": 1.2, "Beverages": 1.3, "Snacks": 1.2, "Frozen": 0.9, "Pantry": 1.0, "Household & Care": 0.8},
        "DS_WEST_END": {"Fresh Produce": 0.9, "Dairy & Eggs": 1.1, "Bakery": 1.0, "Beverages": 1.0, "Snacks": 1.1, "Frozen": 1.1, "Pantry": 1.2, "Household & Care": 1.1},
        "DS_NORTHSIDE": {"Fresh Produce": 1.2, "Dairy & Eggs": 1.2, "Bakery": 1.1, "Beverages": 0.9, "Snacks": 1.0, "Frozen": 1.0, "Pantry": 1.1, "Household & Care": 1.3},
        "DS_SOUTH_BEACH": {"Fresh Produce": 1.3, "Dairy & Eggs": 0.9, "Bakery": 0.9, "Beverages": 1.5, "Snacks": 1.3, "Frozen": 0.8, "Pantry": 0.8, "Household & Care": 0.7},
        "DS_METRO_HUB": {"Fresh Produce": 1.0, "Dairy & Eggs": 1.0, "Bakery": 1.0, "Beverages": 1.0, "Snacks": 1.0, "Frozen": 1.0, "Pantry": 1.0, "Household & Care": 1.0}
    }
    
    # Current inventory track to update the inventory table at the end
    # Structure: {(store_id, sku_id): current_stock_level}
    # Initialized at a healthy level
    current_inventory = {}
    sku_info = {sku[0]: {"category": sku[1], "price": sku[2]} for sku in skus_list}
    
    for store in STORES:
        for sku_id, _, _ in skus_list:
            # Base safety stock and reorder point calculations
            # High price = lower inventory, Low price = higher inventory
            price = sku_info[sku_id]["price"]
            if price > 8.0:
                base_stock = random.randint(15, 30)
            elif price > 4.0:
                base_stock = random.randint(30, 60)
            else:
                base_stock = random.randint(60, 120)
                
            reorder = int(base_stock * 0.3)
            safety = int(base_stock * 0.15)
            
            # Initialize with random healthy stock between reorder and full base_stock
            current_inventory[(store["store_id"], sku_id)] = {
                "stock_level": random.randint(reorder + 10, base_stock),
                "reorder_point": reorder,
                "safety_stock": safety,
                "max_capacity": base_stock
            }
            
    print(f"Generating data for {days} days...")
    
    # Transaction counter
    order_id_counter = 1
    
    # Generate day-by-day
    for d in range(days):
        current_day = start_date + timedelta(days=d)
        date_str = current_day.strftime("%Y-%m-%d")
        
        is_weekend = 1 if current_day.weekday() in (4, 5, 6) else 0 # Fri, Sat, Sun
        # Generate weather: temperature between 60F and 90F depending on season (June/Summer)
        # Seasonal swing + random noise
        temp = 75.0 + 10.0 * math.sin(2 * math.pi * d / 365) + random.uniform(-5, 5)
        
        # Determine active promotions for the day (e.g. 3 categories randomly discounted)
        promo_categories = random.sample(list(SKU_CATEGORIES.keys()), k=2) if random.random() < 0.3 else []
        
        # Simulate inventory replenishment for stores where stock < reorder point
        # Replenishment takes 1 day or is instant in the morning
        for (store_id, sku_id), inv in current_inventory.items():
            if inv["stock_level"] <= inv["reorder_point"]:
                # Replenish to max capacity
                # Generate a historical order log item for supply? (Not in schema, we just increment stock)
                # Random replenishment amount
                replenish_amt = inv["max_capacity"] - inv["stock_level"]
                inv["stock_level"] += replenish_amt
                
        # Generate demand and transactions for the day
        for store in STORES:
            store_id = store["store_id"]
            
            for sku_id, category, price in skus_list:
                # Calculate base demand for SKU
                # Base demand depends on category and price
                if category == "Fresh Produce":
                    base_demand = random.randint(10, 25)
                elif category == "Dairy & Eggs":
                    base_demand = random.randint(8, 20)
                elif category == "Beverages":
                    base_demand = random.randint(12, 30)
                elif category == "Snacks":
                    base_demand = random.randint(10, 22)
                else:
                    base_demand = random.randint(4, 12)
                    
                # Apply store specific preference multiplier
                store_mult = store_preferences[store_id].get(category, 1.0)
                demand = base_demand * store_mult
                
                # Apply weekend booster
                if is_weekend:
                    demand *= 1.4 if category in ["Beverages", "Snacks", "Bakery"] else 1.2
                    
                # Apply temperature booster for beverages/ice cream
                if temp > 82.0 and category in ["Beverages", "Frozen"]:
                    demand *= 1.3
                elif temp < 68.0 and category in ["Bakery", "Dairy & Eggs"]:
                    demand *= 1.1
                    
                # Apply promotion booster
                promo_active = 0
                if category in promo_categories and random.random() < 0.5:
                    demand *= 1.6
                    promo_active = 1
                    
                # Add random noise
                demand = int(demand + random.normalvariate(0, 2))
                demand = max(0, demand)
                
                # Write to historical demand table
                cursor.execute("""
                INSERT INTO historical_demand (date, store_id, sku_id, actual_demand, is_weekend, temperature, promotion_active)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (date_str, store_id, sku_id, demand, is_weekend, temp, promo_active))
                
                # If within the last 14 days, generate granular order-level transactions
                # to simulate actual real-time grocery app orders
                if d >= (days - 14) and demand > 0:
                    # Distribute daily demand into multiple individual orders
                    # Grocery order quantity usually 1-4 items per transaction
                    items_left = demand
                    
                    while items_left > 0:
                        qty = random.randint(1, min(4, items_left))
                        items_left -= qty
                        
                        # Generate order hour based on typical grocery app usage peaks
                        # Breakfast peak: 8 AM - 10 AM (15%)
                        # Afternoon: 12 PM - 2 PM (20%)
                        # Evening Peak: 5 PM - 9 PM (50%)
                        # Other hours: (15%)
                        hour_roll = random.random()
                        if hour_roll < 0.15:
                            hour = random.randint(8, 10)
                        elif hour_roll < 0.35:
                            hour = random.randint(12, 14)
                        elif hour_roll < 0.85:
                            hour = random.randint(17, 21)
                        else:
                            # Avoid closed store hours (mostly)
                            hour = random.choice([6, 7, 11, 15, 16, 22])
                            
                        minute = random.randint(0, 59)
                        second = random.randint(0, 59)
                        order_time_str = f"{date_str} {hour:02d}:{minute:02d}:{second:02d}"
                        
                        order_id = f"ORD_{order_id_counter:07d}"
                        order_id_counter += 1
                        
                        # Inventory check
                        inv = current_inventory[(store_id, sku_id)]
                        status = "fulfilled"
                        delivery_time = None
                        driver_id = f"DRV_{random.randint(101, 150)}"
                        
                        if inv["stock_level"] >= qty:
                            # Full fulfillment
                            inv["stock_level"] -= qty
                            
                            # Delivery time simulation (Log-normal distribution)
                            # Average delivery time: 18 minutes. Standard deviation: 6 minutes
                            # Peak hours might have higher delivery times due to driver constraints or traffic
                            mean_time = 18
                            if hour in [18, 19, 20]: # Peak rush hour traffic
                                mean_time += 6
                            if promo_active: # Peak store packing load
                                mean_time += 3
                                
                            delivery_time = int(random.lognormvariate(math.log(mean_time), 0.25))
                            delivery_time = max(8, min(60, delivery_time)) # Keep reasonable (8 to 60 mins)
                            
                            if delivery_time > 30:
                                status = "delayed"
                        else:
                            # Stockout occurred!
                            # Partial fulfillment or complete stockout
                            if inv["stock_level"] > 0:
                                # Partially fulfilled
                                fulfilled_qty = inv["stock_level"]
                                inv["stock_level"] = 0
                                # Log delivery for fulfilled part
                                delivery_time = int(random.lognormvariate(math.log(18), 0.25))
                                status = "fulfilled"
                            else:
                                # Complete stockout
                                qty = 0
                                status = "stockout"
                                delivery_time = None
                                driver_id = None
                                
                        if qty > 0 or status == "stockout":
                            cursor.execute("""
                            INSERT INTO orders (order_id, timestamp, store_id, sku_id, quantity, price_per_unit, delivery_time_mins, fulfillment_status, driver_id)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """, (order_id, order_time_str, store_id, sku_id, qty, price, delivery_time, status, driver_id))
                            
    # Finally, insert current inventory snapshots
    for (store_id, sku_id), inv in current_inventory.items():
        cursor.execute("""
        INSERT INTO inventory (store_id, sku_id, stock_level, reorder_point, safety_stock)
        VALUES (?, ?, ?, ?, ?)
        """, (store_id, sku_id, inv["stock_level"], inv["reorder_point"], inv["safety_stock"]))
        
    conn.commit()
    conn.close()
    print("Database population completed successfully.")

def run_simulation():
    print("Initializing Database...")
    init_db()
    print("Generating stores and products...")
    skus_list = generate_static_data()
    print("Simulating historical sales, stockouts, and order metrics...")
    generate_historical_demand_and_orders(skus_list, days=90)

if __name__ == "__main__":
    run_simulation()
