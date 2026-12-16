const { Pool, types } = require('pg');
require('dotenv').config();

// NUMERIC (prices) -> JS number, COUNT()/BIGINT -> JS number
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10)));
// DATE -> local-noon timestamp string, so a due date never slips a day when shown in US time zones
types.setTypeParser(1082, (v) => (v === null ? null : `${v}T12:00:00`));

const useUrl = Boolean(process.env.DATABASE_URL);
const pgPool = new Pool(useUrl
  ? {
      connectionString: process.env.DATABASE_URL,
      // Hosted Postgres (Neon, Supabase, Render...) requires TLS; local doesn't
      ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false }
    }
  : {
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'kamistor',
      max: 10
    });

// The routes were written against mysql2's API. This keeps that contract on PostgreSQL:
//  - "?" placeholders become $1, $2 ...
//  - "IN (?)" with an array becomes "= ANY($n)"
//  - SELECT resolves to [rows]; writes resolve to [{ affectedRows, rows }]
const toPostgres = (sql, params = []) => {
  const values = [];
  let i = 0;
  const text = sql.replace(/IN\s*\(\s*\?\s*\)|\?/gi, (match) => {
    const value = params[i++];
    if (/^IN/i.test(match)) {
      values.push(Array.isArray(value) ? value : [value]);
      return `= ANY($${values.length})`;
    }
    values.push(value === undefined ? null : value);
    return `$${values.length}`;
  });
  return { text, values };
};

const query = async (sql, params) => {
  const { text, values } = toPostgres(sql, params);
  const result = await pgPool.query(text, values);
  if (result.command === 'SELECT') {
    return [result.rows, result.fields];
  }
  return [{ affectedRows: result.rowCount, rows: result.rows }, result.fields];
};

// Run several queries atomically: transaction(async (tx) => { await tx.query(...) })
// Any thrown error rolls everything back.
const transaction = async (fn) => {
  const client = await pgPool.connect();
  const tx = {
    query: async (sql, params) => {
      const { text, values } = toPostgres(sql, params);
      const result = await client.query(text, values);
      return result.command === 'SELECT'
        ? [result.rows, result.fields]
        : [{ affectedRows: result.rowCount, rows: result.rows }, result.fields];
    }
  };
  try {
    await client.query('BEGIN');
    const out = await fn(tx);
    await client.query('COMMIT');
    return out;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  query,
  transaction,
  end: () => pgPool.end(),
  raw: pgPool
};
