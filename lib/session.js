import { cookies } from 'next/headers'
import { query } from './db.js'
import { appUrl } from './appUrl.js'
import { hash, makeToken } from './secrets.js'

// Who is asking. Signed in people and visitors are both recognised by a cookie with a
// long random text, of which the database only has a hash.
const DAY = 24 * 60 * 60
const SESSION_DAYS = 180
const VISITOR_DAYS = 400 // the longest a browser allows

const OPTIONS = { httpOnly: true, sameSite: 'lax', secure: appUrl.protocol === 'https:', path: '/' }

export async function setCookie(name, value, seconds) {
  (await cookies()).set(name, value, { ...OPTIONS, maxAge: seconds })
}

export async function readCookie(name) {
  return (await cookies()).get(name)?.value || ''
}

// Returns the signed in user, or null.
export async function getUser() {
  const token = await readCookie('session')
  if (!token) return null
  const [user] = await query(`
    SELECT users.* FROM sessions JOIN users ON users.id = user_id
    WHERE token_hash = $1 AND expires_at > now()`, [hash(token)])
  return user || null
}

export async function startSession(userId) {
  const token = makeToken()
  await query('DELETE FROM sessions WHERE expires_at < now()')
  await query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))', [hash(token), userId, SESSION_DAYS])
  await setCookie('session', token, SESSION_DAYS * DAY)
}

export async function endSession() {
  await query('DELETE FROM sessions WHERE token_hash = $1', [hash(await readCookie('session'))])
  await setCookie('session', '', 0)
}

// For someone without an account who adds something. Makes the cookie the first time.
export async function getVisitorId() {
  const token = await readCookie('visitor')
  const [known] = token ? await query('SELECT id FROM visitors WHERE token_hash = $1', [hash(token)]) : []
  if (known) return known.id
  const fresh = makeToken()
  const [added] = await query('INSERT INTO visitors (token_hash) VALUES ($1) RETURNING id', [hash(fresh)])
  await setCookie('visitor', fresh, VISITOR_DAYS * DAY)
  return added.id
}
