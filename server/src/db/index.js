// Database access. With DATABASE_URL set (e.g. Neon or local Postgres) the app
// uses a real PostgreSQL pool. Without it, it falls back to pg-mem, an in-memory
// Postgres engine, so the demo and the test suite run with zero setup.
const fs = require('fs');
const path = require('path');

let poolPromise = null;
let mode = 'memory';

async function createPool() {
  let pool;
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const url = process.env.DATABASE_URL;
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    pool = new Pool({
      connectionString: url,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
    mode = 'postgres';
  } else {
    const { newDb } = require('pg-mem');
    const mem = newDb({ autoCreateForeignKeyIndices: true });
    const { Pool } = mem.adapters.createPg();
    pool = new Pool();
    mode = 'memory';
  }

  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  // pg-mem runs statements one at a time more reliably than as a batch.
  for (const stmt of schema.split(';').map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean)) {
    await pool.query(stmt);
  }

  if (process.env.SKIP_SEED !== '1') {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
    if (rows[0].n === 0) {
      const { seed } = require('./seed');
      await seed(pool);
    }
  }
  return pool;
}

function getPool() {
  if (!poolPromise) {
    poolPromise = createPool().catch((err) => {
      poolPromise = null;
      throw err;
    });
  }
  return poolPromise;
}

async function query(text, params = []) {
  const pool = await getPool();
  const res = await pool.query(text, params);
  return res.rows;
}

async function one(text, params = []) {
  const rows = await query(text, params);
  return rows[0] || null;
}

// Builds "$1, $2, ..." for IN (...) lists, starting after `offset` params.
function placeholders(count, offset = 0) {
  return Array.from({ length: count }, (_, i) => `$${i + 1 + offset}`).join(', ');
}

// Test helper: drop the pool so each test file gets a fresh database.
function reset() {
  poolPromise = null;
}

module.exports = { query, one, placeholders, getPool, reset, getMode: () => mode };
