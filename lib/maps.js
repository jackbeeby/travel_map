import { getAddressProblem } from './address.js'
import { query, transaction } from './db.js'
import { Refused } from './refused.js'
import { makeAddress } from './secrets.js'

export async function findMap(address) {
  const [map] = await query('SELECT * FROM maps WHERE lower(slug) = lower($1)', [address])
  return map
}

// What someone is on a map: owner, member or visitor. `user` is null without an account.
export async function getRole(map, user) {
  if (!user) return 'visitor'
  if (map.owner_id === user.id) return 'owner'
  const found = await query('SELECT 1 FROM map_members WHERE map_id = $1 AND email = $2', [map.id, user.email])
  return found.length > 0 ? 'member' : 'visitor'
}

export const canEdit = (map, role) => map.is_public || role !== 'visitor'

// The maps someone may use as theirs: their own, and those they are invited to. Everyone
// uses one at a time. (Before, people could make several; those are still in this list.)
export async function getMapsOf(user) {
  return query(`
    SELECT slug, maps.name, is_public, owner_id = $1 AS is_mine, maps.id = $3 AS is_main, users.name AS owner_name
    FROM maps LEFT JOIN users ON users.id = owner_id
    WHERE owner_id = $1 OR maps.id = $3 OR maps.id IN (SELECT map_id FROM map_members WHERE email = $2)
    ORDER BY maps.id = $3 DESC NULLS LAST, maps.id`, [user.id, user.email, user.main_map_id])
}

// The map that opens at /, or undefined for someone who still has to choose one.
export async function getMainMap(user) {
  const [map] = await query('SELECT * FROM maps WHERE id = $1', [user.main_map_id])
  return map
}

// Only your own map, or one you are a member of.
export async function setMainMap(user, address) {
  const map = await findMap(address)
  if (!map) throw new Refused(404, 'That map no longer exists.')
  if ((await getRole(map, user)) === 'visitor') throw new Refused(403, `Ask the owner to add ${user.email} as a member first.`)
  await query('UPDATE users SET main_map_id = $1 WHERE id = $2', [map.id, user.id])
}

// Makes someone's own map, and opens it from now on. One per person.
export async function createMap(user, name) {
  return transaction(async (client) => {
    // The lock makes two requests at once wait for each other.
    await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [user.id])
    const { rows: owned } = await client.query('SELECT 1 FROM maps WHERE owner_id = $1', [user.id])
    if (owned.length > 0) throw new Refused(400, 'You already have a map of your own.')
    const { rows: [added] } = await client.query(
      'INSERT INTO maps (slug, name, owner_id) VALUES ($1, $2, $3) RETURNING *',
      [makeAddress(), cleanName(name), user.id],
    )
    await client.query('UPDATE users SET main_map_id = $1 WHERE id = $2', [added.id, user.id])
    return added
  })
}

// `changes` can have a name, an address (slug) and is_public.
export async function changeMap(map, changes) {
  const name = changes?.name === undefined ? map.name : cleanName(changes.name)
  const slug = changes?.slug === undefined ? map.slug : String(changes.slug).trim()
  const isPublic = typeof changes?.is_public === 'boolean' ? changes.is_public : map.is_public
  const problem = slug !== map.slug && getAddressProblem(slug)
  if (problem) throw new Refused(400, problem)
  try {
    const [saved] = await query(
      'UPDATE maps SET name = $1, slug = $2, is_public = $3 WHERE id = $4 RETURNING slug, name, is_public',
      [name, slug, isPublic, map.id],
    )
    return saved
  } catch (error) {
    if (error.code === '23505') throw new Refused(409, `/${slug} is already taken. Choose another address.`)
    throw error
  }
}

export async function getMembers(map) {
  return query(`
    SELECT map_members.email, users.name FROM map_members LEFT JOIN users USING (email)
    WHERE map_id = $1 ORDER BY map_members.created_at`, [map.id])
}

export async function addMember(map, email) {
  await query('INSERT INTO map_members (map_id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [map.id, email])
}

export async function removeMember(map, email) {
  await query('DELETE FROM map_members WHERE map_id = $1 AND email = $2', [map.id, email])
  // They choose again at the next visit. The owner cannot lose their own map this way.
  await query('UPDATE users SET main_map_id = NULL WHERE main_map_id = $1 AND email = $2 AND id IS DISTINCT FROM $3', [map.id, email, map.owner_id])
}

function cleanName(name) {
  const clean = String(name ?? '').trim().slice(0, 60)
  if (!clean) throw new Refused(400, 'Give the map a name.')
  return clean
}
