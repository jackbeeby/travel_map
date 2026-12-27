import { query, transaction } from './db.js'
import { broadcastChange } from './live.js'
import { cleanLocation, INSERT_SQL, toParams, UPDATE_SQL } from './locations.js'
import { deleteLocations, MEDIA_OF_LOCATION } from './media.js'
import { Refused } from './refused.js'

// Everything that can be done with the places on a map. This knows nothing about web
// requests, so that something other than the website, such as Claude, can use it too.
// Check first whether the person may do it (lib/maps.js).
//
// `author` is who does it: { userId } or { visitorId }.

const MAX_ROWS = 5000

// The person who added a place. `key` tells people apart.
const ADDED_BY = `CASE
  WHEN added_by_user IS NOT NULL THEN (
    SELECT json_build_object('key', 'user-' || id, 'name', coalesce(nullif(name, ''), 'Someone'), 'initials', coalesce(nullif(initials, ''), '?'))
    FROM users WHERE id = added_by_user)
  WHEN added_by_visitor IS NOT NULL THEN
    json_build_object('key', 'guest-' || added_by_visitor, 'name', 'Guest ' || added_by_visitor, 'initials', 'G' || added_by_visitor)
  END`

export async function getPlaces(mapId) {
  return query(`
    SELECT locations.*, ${MEDIA_OF_LOCATION} AS media, ${ADDED_BY} AS added_by
    FROM locations WHERE map_id = $1 ORDER BY created_at DESC, id DESC`, [mapId])
}

export async function addPlace(mapId, author, input) {
  const { location, error } = cleanLocation(input)
  if (error) throw new Refused(400, error)
  const [saved] = await query(INSERT_SQL, toRow(mapId, author, location))
  broadcastChange(mapId)
  return saved
}

// One bad row stops the lot, so an import never ends up half done.
export async function addPlaces(mapId, author, rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Refused(400, 'There is nothing to import.')
  if (rows.length > MAX_ROWS) throw new Refused(400, `Import at most ${MAX_ROWS} places at a time.`)
  const cleaned = rows.map(cleanLocation)
  const badRow = cleaned.findIndex((row) => row.error)
  if (badRow !== -1) throw new Refused(400, `Row ${badRow + 1}: ${cleaned[badRow].error}`)

  await transaction(async (client) => {
    for (const { location } of cleaned) await client.query(INSERT_SQL, toRow(mapId, author, location))
  })
  broadcastChange(mapId)
  return cleaned.length
}

// `changes` has only the fields that are different. The others stay as they are, so two
// people can edit different things about the same place.
export async function changePlace(mapId, id, changes) {
  const saved = await transaction(async (client) => {
    // FOR UPDATE makes a second save of this place wait for this one.
    const current = await client.query('SELECT * FROM locations WHERE id = $1 AND map_id = $2 FOR UPDATE', [id, mapId])
    if (current.rows.length === 0) throw new Refused(404, 'That place no longer exists.')
    const { location, error } = cleanLocation({ ...current.rows[0], ...changes })
    if (error) throw new Refused(400, error)
    const updated = await client.query(UPDATE_SQL, [...toParams(location), id])
    return updated.rows[0]
  })
  broadcastChange(mapId)
  return saved
}

// Returns how many of them were there to delete.
export async function deletePlaces(mapId, ids) {
  const count = await deleteLocations(mapId, ids)
  if (count > 0) broadcastChange(mapId)
  return count
}

const toRow = (mapId, { userId, visitorId }, location) => [...toParams(location), mapId, userId ?? null, visitorId ?? null]
