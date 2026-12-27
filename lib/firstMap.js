import { getAddressProblem } from './address.js'
import { query } from './db.js'
import { makeAddress } from './secrets.js'

// Before there were accounts, there was one map. It became the first map: it takes all
// places that have no map, keeps its address in FIRST_MAP_ADDRESS, and belongs to
// whoever signs in with the email in FIRST_MAP_OWNER. Reels from Instagram go there too.

// Runs at every start, right after the schema, so it must be safe to repeat.
export async function prepareFirstMap(client) {
  const address = process.env.FIRST_MAP_ADDRESS?.trim() || ''
  const problem = address && getAddressProblem(address)
  if (problem) console.error(`FIRST_MAP_ADDRESS is not used: ${problem}`)
  const wanted = problem ? '' : address

  let { rows: [first] } = await client.query('SELECT id, slug, owner_id FROM maps ORDER BY id LIMIT 1')
  if (!first) {
    const { rows: [old] } = await client.query('SELECT EXISTS (SELECT 1 FROM locations) OR EXISTS (SELECT 1 FROM media) AS found')
    if (!old.found && !wanted) return
    const added = await client.query(
      `INSERT INTO maps (slug, name, is_public) VALUES ($1, 'Travel Map', true) RETURNING id, slug, owner_id`,
      [wanted || makeAddress()],
    )
    first = added.rows[0]
    console.log(`The first map is at /${first.slug}`)
  } else if (wanted && !first.owner_id && first.slug !== wanted) {
    // Once it has an owner, the address is theirs to change.
    await client.query('UPDATE maps SET slug = $1 WHERE id = $2', [wanted, first.id])
  }
  await client.query('UPDATE locations SET map_id = $1 WHERE map_id IS NULL', [first.id])
  await client.query('UPDATE media SET map_id = $1 WHERE map_id IS NULL', [first.id])
}

export async function getFirstMapId() {
  const [first] = await query('SELECT id FROM maps ORDER BY id LIMIT 1')
  return first?.id
}

// Gives the first map to its owner. `email` was just proven by signing in.
export async function claimFirstMap(client, user) {
  const owner = process.env.FIRST_MAP_OWNER?.trim().toLowerCase()
  if (!owner || user.email !== owner) return
  const { rows: [claimed] } = await client.query(
    'UPDATE maps SET owner_id = $1 WHERE id = (SELECT id FROM maps ORDER BY id LIMIT 1) AND owner_id IS NULL RETURNING id',
    [user.id],
  )
  if (claimed) await client.query('UPDATE users SET main_map_id = $1 WHERE id = $2', [claimed.id, user.id])
}
