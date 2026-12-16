// Checks the PostgreSQL connection and lists the tables. Usage: node test-connection.js
require('dotenv').config();
const pool = require('./config/db');

(async () => {
  try {
    const [rows] = await pool.query('SELECT current_database() AS current_db, NOW() AS server_time');
    console.log('Connected to', rows[0].current_db, 'at', rows[0].server_time);
    const [tables] = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
    );
    console.log(`${tables.length} tables:`, tables.map(t => t.table_name).join(', '));
    await pool.end();
  } catch (error) {
    console.error('Connection failed:', error.message);
    console.error('Check DATABASE_URL (or DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME) in backend/.env');
    process.exit(1);
  }
})();