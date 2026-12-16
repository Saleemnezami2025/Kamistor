# Setup Steps - Quick Guide

## ✅ Step 1: Install Dependencies (if not done)

Navigate to the server directory and install:
```bash
cd C:\Users\Abdullah\Desktop\kamistor_backend\server
npm install
```

## ✅ Step 2: Create Database

Open MySQL command line or MySQL Workbench and run:

```sql
CREATE DATABASE IF NOT EXISTS kamistor;
```

Or use the command line:
```bash
mysql -u root -e "CREATE DATABASE IF NOT EXISTS kamistor;"
```

## ✅ Step 3: Run Schema (Create Tables)

Import the schema to create all tables:

**Option A: Using MySQL command line**
```bash
mysql -u root kamistor < database/schema.sql
```

**Option B: Using MySQL Workbench**
1. Open MySQL Workbench
2. Connect to your MySQL server
3. Select the `kamistor` database
4. File → Open SQL Script → Select `database/schema.sql`
5. Click the Execute button (⚡)

**Option C: Copy-paste in MySQL command line**
```bash
mysql -u root kamistor
```
Then copy and paste the entire contents of `database/schema.sql`

## ✅ Step 4: Verify Tables Were Created

Run this in MySQL:
```sql
USE kamistor;
SHOW TABLES;
```

You should see 19 tables:
- admin_access
- admin_credentials
- bank_accounts
- cart_items
- categories
- custom_orders
- custom_products
- outfit_bundles
- orders
- payment_settings
- products
- referral_codes
- referrals
- reviews
- store_settings
- style_profiles
- user_measurements
- users
- wishlist

## ✅ Step 5: Start the Server

```bash
# Development mode (with auto-restart)
npm run dev

# OR Production mode
npm start
```

You should see:
```
Server running on port 5000
```

## ✅ Step 6: Test the Connection

Open your browser or use curl:
```
http://localhost:5000/api/products
```

You should get an empty array `[]` (no products yet, but the API is working!)

## Troubleshooting

### If you get "Cannot connect to MySQL"
- Make sure MySQL is running
- Check your `.env` file has correct credentials
- Verify database `kamistor` exists

### If you get "Table doesn't exist"
- Make sure you ran the schema.sql file
- Check you're using the correct database: `USE kamistor;`

### If you get "Port 5000 already in use"
- Change PORT in `.env` to another number (e.g., 5001)
- Or stop the process using port 5000

