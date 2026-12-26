// Brings an older database up to date on start-up, so a server that was updated with `git pull`
// doesn't break because a new column or table is missing.
//
// Only the additive statements from database/schema.sql are run — CREATE TABLE IF NOT EXISTS,
// CREATE INDEX IF NOT EXISTS and ALTER TABLE ... ADD COLUMN IF NOT EXISTS. They never change or delete
// existing data, and running them again does nothing. Everything else in the file (data fixes, triggers)
// is left for a person to run.
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const SCHEMA = path.join(__dirname, '..', '..', 'database', 'schema.sql');
const SAFE = /^(CREATE TABLE IF NOT EXISTS|CREATE (UNIQUE )?INDEX IF NOT EXISTS|ALTER TABLE\s+[\w."]+\s+ADD COLUMN IF NOT EXISTS)\b/i;

function additiveStatements(sql) {
  // Drop comments, then split on semicolons; function bodies ($$ ... $$) never match SAFE and are skipped
  const clean = sql.split(/\r?\n/).map(line => line.replace(/--.*$/, '')).join('\n');
  return clean.split(';').map(s => s.trim()).filter(s => SAFE.test(s));
}

async function ensureSchema() {
  if (process.env.AUTO_SCHEMA === 'off' || !fs.existsSync(SCHEMA)) return { ran: 0, failed: 0 };
  const statements = additiveStatements(fs.readFileSync(SCHEMA, 'utf8'));
  let failed = 0;
  for (const statement of statements) {
    try {
      await pool.query(statement);
    } catch (error) {
      failed += 1;
      console.error(`[schema] skipped: ${statement.split('\n')[0].slice(0, 90)} — ${error.message}`);
    }
  }
  return { ran: statements.length, failed };
}

module.exports = { ensureSchema, additiveStatements };
