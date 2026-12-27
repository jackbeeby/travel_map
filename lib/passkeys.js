import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { appUrl } from './appUrl.js'
import { query } from './db.js'
import { Refused } from './refused.js'
import { hash, makeToken } from './secrets.js'
import { readCookie, setCookie } from './session.js'

// Passkeys: Face ID, Touch ID and the like. The browser proves that it has the key by
// signing a challenge, which is remembered here until it comes back.
const MINUTES = 5
const EXPECTED = { expectedOrigin: appUrl.origin, expectedRPID: appUrl.hostname, requireUserVerification: true }
const FAILED = 'That passkey did not work. Try again, or use a code by email.'

export async function getNewPasskeyOptions(user) {
  const existing = await query('SELECT id, transports FROM passkeys WHERE user_id = $1', [user.id])
  const options = await generateRegistrationOptions({
    rpName: 'Travel Map',
    rpID: appUrl.hostname,
    userID: new TextEncoder().encode(`user-${user.id}`),
    userName: user.email,
    userDisplayName: user.name || user.email,
    excludeCredentials: existing,
    // Kept on the device, so that signing in needs no email address.
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  })
  await rememberChallenge(options.challenge)
  return options
}

export async function savePasskey(user, response) {
  const { registrationInfo } = await verify(verifyRegistrationResponse, response)
  const { id, publicKey, counter, transports } = registrationInfo.credential
  const saved = await query(
    'INSERT INTO passkeys (id, user_id, public_key, counter, transports) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING id',
    [id, user.id, Buffer.from(publicKey), counter, transports || []],
  )
  if (saved.length === 0) throw new Refused(400, FAILED)
}

export async function getSignInOptions() {
  const options = await generateAuthenticationOptions({ rpID: appUrl.hostname, userVerification: 'required' })
  await rememberChallenge(options.challenge)
  return options
}

// Returns the id of the user the passkey belongs to.
export async function checkPasskey(response) {
  const [passkey] = await query('SELECT * FROM passkeys WHERE id = $1', [String(response?.id ?? '')])
  if (!passkey) throw new Refused(400, 'That passkey is not known here. Use a code by email.')
  const { authenticationInfo } = await verify(verifyAuthenticationResponse, response, {
    credential: { id: passkey.id, publicKey: new Uint8Array(passkey.public_key), counter: Number(passkey.counter), transports: passkey.transports },
  })
  await query('UPDATE passkeys SET counter = $1 WHERE id = $2', [authenticationInfo.newCounter, passkey.id])
  return passkey.user_id
}

async function verify(check, response, extra) {
  const expectedChallenge = await takeChallenge()
  try {
    const result = await check({ response, expectedChallenge, ...EXPECTED, ...extra })
    if (result.verified) return result
  } catch (error) {
    console.error('Passkey refused:', error.message)
  }
  throw new Refused(400, FAILED)
}

async function rememberChallenge(challenge) {
  const token = makeToken()
  await query('DELETE FROM passkey_challenges WHERE expires_at < now()')
  await query('INSERT INTO passkey_challenges (token_hash, challenge, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))', [hash(token), challenge, MINUTES])
  await setCookie('passkey', token, MINUTES * 60)
}

// Every challenge works once.
async function takeChallenge() {
  const [row] = await query('DELETE FROM passkey_challenges WHERE token_hash = $1 AND expires_at > now() RETURNING challenge', [hash(await readCookie('passkey'))])
  if (!row) throw new Refused(400, 'That took too long. Try again.')
  return row.challenge
}
