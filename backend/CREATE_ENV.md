# Create .env File

Since `.env` files are gitignored, you need to create it manually.

## Steps:

1. In the `server/` directory, create a new file named `.env` (with the dot at the beginning)

2. Copy and paste this content:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=kamistor
JWT_SECRET=your_jwt_secret_key_change_this_in_production
PORT=5000
```

3. Save the file

## Note:
- Leave `DB_PASSWORD` empty (no value after the `=`)
- Change `JWT_SECRET` to a random secure string for production
- The database configuration will use these values, or fall back to defaults if .env is missing

## Test Connection:

After creating the .env file, test the connection:
```bash
node test-connection.js
```

This will verify that:
- ✅ Database connection works
- ✅ Database "kamistor" is accessible
- ✅ All tables are present




