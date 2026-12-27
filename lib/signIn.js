import { query, transaction } from './db.js'
import { hasEmail, sendEmail } from './email.js'
import { claimFirstMap } from './firstMap.js'
import { Refused } from './refused.js'
import { hash, makeCode } from './secrets.js'

// Signing in with a code by email. Whoever can read the email is the owner of the
// account, so this is also how an account is made.
const CODE_MINUTES = 10
const MAX_ATTEMPTS = 5 // per code
const MAX_CODES = 10 // per address and day, so guessing takes centuries
const MAX_EMAILS = 100 // per hour, for all addresses together

const sent = (globalThis.sentEmails ??= [])

export function cleanEmail(text) {
  const email = String(text ?? '').trim().toLowerCase()
  if (email.length > 200 || !/^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(email)) {
    throw new Refused(400, 'That is not an email address.')
  }
  return email
}

export async function sendCode(email) {
  const isTrying = process.env.NODE_ENV !== 'production'
  if (!hasEmail && !isTrying) throw new Refused(503, 'Email is not set up yet. See docs/ACCOUNTS.md.')
  while (sent.length > 0 && sent[0] < Date.now() - 60 * 60 * 1000) sent.shift()
  if (sent.length >= MAX_EMAILS) throw new Refused(429, 'Too many codes were asked for. Try again in an hour.')

  const code = makeCode()
  const saved = await query(`
    INSERT INTO login_codes AS old (email, code_hash, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))
    ON CONFLICT (email) DO UPDATE SET
      code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = now(),
      sent_count = CASE WHEN old.counted_from < now() - interval '1 day' THEN 1 ELSE old.sent_count + 1 END,
      counted_from = CASE WHEN old.counted_from < now() - interval '1 day' THEN now() ELSE old.counted_from END
    WHERE old.sent_at < now() - interval '30 seconds'
      AND (old.sent_count < $4 OR old.counted_from < now() - interval '1 day')
    RETURNING email`, [email, hash(email + code), CODE_MINUTES, MAX_CODES])
  if (saved.length === 0) throw new Refused(429, 'A code was sent just now, or too often today. Look in your email, or try again later.')

  if (!hasEmail) return console.log(`Sign-in code for ${email}: ${code}`)
  sent.push(Date.now())
  try {
    await sendEmail({
      to: email,
      subject: `${code} is your Travel Map code`,
      text: `Your code to sign in to Travel Map is ${code}\n\nIt works for ${CODE_MINUTES} minutes. If you did not ask for it, you can ignore this email.`,
    })
  } catch (error) {
    console.error('Email could not be sent:', error.message)
    await query(`UPDATE login_codes SET sent_at = now() - interval '1 minute' WHERE email = $1`, [email])
    throw new Refused(502, 'The email could not be sent. Try again later.')
  }
}

// Returns the user, who is new if there was no account with this email.
export async function checkCode(email, code) {
  // Counts first, so that many guesses at once do not get around the limit.
  const [row] = await query(`
    UPDATE login_codes SET attempts = attempts + 1
    WHERE email = $1 AND expires_at > now() AND attempts < $2 RETURNING code_hash`, [email, MAX_ATTEMPTS])
  const isRight = row?.code_hash === hash(email + String(code ?? '').replace(/\D/g, ''))
  // Every code works once.
  const used = isRight ? await query(`
    UPDATE login_codes SET expires_at = now() - interval '1 second'
    WHERE email = $1 AND code_hash = $2 AND expires_at > now() RETURNING email`, [email, row.code_hash]) : []
  if (used.length === 0) throw new Refused(400, 'That code is wrong or too old. Check it, or ask for a new one.')

  return transaction(async (client) => {
    await client.query('INSERT INTO users (email) VALUES ($1) ON CONFLICT DO NOTHING', [email])
    const { rows: [user] } = await client.query('SELECT * FROM users WHERE email = $1', [email])
    await claimFirstMap(client, user)
    return user
  })
}
