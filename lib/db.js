import pg from 'pg'
import { prepareFirstMap } from './firstMap.js'
import { SCHEMA } from './schema.js'
import { TRIP_SCHEMA } from './tripSchema.js'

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
  globalThis.dbReady ??= inTransaction(async (client) => {
    await client.query(SCHEMA)
    await client.query(TRIP_SCHEMA)
    await prepareFirstMap(client)
  })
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
  return inTransaction(work)
}

async function inTransaction(work) {
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    // If this fails too, the first error is the one worth reporting.
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
