import pg from 'pg'
import { SCHEMA } from './schema.js'

// Kept on globalThis so hot reloading in development reuses the same pool.
function getPool() {
  if (!globalThis.dbPool) {
    globalThis.dbPool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
    // Without this, Postgres restarting would crash the app.
    globalThis.dbPool.on('error', (error) => console.error('Database connection lost:', error.message))
  }
  return globalThis.dbPool
}

// Creates the tables once. If the database is not up yet, the next query retries.
async function ensureSchema() {
  globalThis.dbReady ??= getPool().query(SCHEMA)
  try {
    await globalThis.dbReady
  } catch (error) {
    globalThis.dbReady = null
    throw error
  }
}

export async function query(sql, params) {
  await ensureSchema()
  const result = await getPool().query(sql, params)
  return result.rows
}

// Runs `work(client)` so that either everything in it is saved, or nothing is.
export async function transaction(work) {
  await ensureSchema()
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
