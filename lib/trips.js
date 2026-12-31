import { query, transaction } from './db.js'
import { broadcastChange } from './live.js'
import { deleteFiles, MEDIA_OF_ITEM } from './media.js'
import { Refused } from './refused.js'
import { cleanItem, cleanTrip } from './tripRules.js'

// Everything that can be done with trips, notes and hearts. Like lib/mapPlaces.js it
// knows nothing about web requests. Only for members: check that first (lib/maps.js).
const MAX_TRIPS = 200 // per map
const MAX_ITEMS = 2000 // per trip

const TRIP_FIELDS = ['name', 'start_date', 'days', 'day_one', 'time_zone', 'home_zone']
const ITEM_FIELDS = ['location_id', 'kind', 'title', 'day', 'notes', 'link']
// As text, because a date without a time has no time zone.
const TRIP_COLUMNS = 'id, name, start_date::text AS start_date, days, day_one, time_zone, home_zone'

// All that members see besides the places. `people` are those with an account.
export async function getPlan(map, user) {
  const [trips, items, people, favourites] = await Promise.all([
    query(`SELECT ${TRIP_COLUMNS} FROM trips WHERE map_id = $1 ORDER BY trips.start_date DESC NULLS FIRST, id DESC`, [map.id]),
    query(`
      SELECT trip_items.*, ${MEDIA_OF_ITEM} AS media FROM trip_items JOIN trips ON trips.id = trip_id
      WHERE map_id = $1 ORDER BY day NULLS FIRST, position, trip_items.id`, [map.id]),
    query(`
      SELECT id, coalesce(nullif(name, ''), 'Someone') AS name, coalesce(nullif(initials, ''), '?') AS initials FROM users
      WHERE id = $1 OR email IN (SELECT email FROM map_members WHERE map_id = $2) ORDER BY id`, [map.owner_id, map.id]),
    query(`
      SELECT location_id, user_id FROM favourites JOIN locations ON locations.id = location_id
      WHERE map_id = $1 ORDER BY favourites.created_at`, [map.id]),
  ])
  const itemsOf = Map.groupBy(items, (item) => item.trip_id)
  return { me: user.id, people, favourites, trips: trips.map((trip) => ({ ...trip, items: itemsOf.get(trip.id) || [] })) }
}

export async function addTrip(mapId, userId, input) {
  const { trip, error } = cleanTrip(input)
  if (error) throw new Refused(400, error)
  const [{ count }] = await query('SELECT count(*)::int AS count FROM trips WHERE map_id = $1', [mapId])
  if (count >= MAX_TRIPS) throw new Refused(400, `A map can have at most ${MAX_TRIPS} trips.`)
  const [saved] = await query(`
    INSERT INTO trips (${TRIP_FIELDS.join(', ')}, map_id, created_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${TRIP_COLUMNS}`,
  [...TRIP_FIELDS.map((field) => trip[field]), mapId, userId])
  broadcastChange(mapId)
  return saved
}

// What is on a day that no longer exists goes back to the ideas.
export async function changeTrip(mapId, id, changes) {
  const saved = await transaction(async (client) => {
    const current = await lockTrip(client, mapId, id)
    const { trip, error } = cleanTrip({ ...current, ...changes })
    if (error) throw new Refused(400, error)
    const updated = await client.query(`
      UPDATE trips SET ${TRIP_FIELDS.map((field, i) => `${field} = $${i + 1}`).join(', ')}, updated_at = now()
      WHERE id = $7 RETURNING ${TRIP_COLUMNS}`, [...TRIP_FIELDS.map((field) => trip[field]), id])
    await client.query('UPDATE trip_items SET day = NULL WHERE trip_id = $1 AND day >= $2', [id, trip.days])
    return updated.rows[0]
  })
  broadcastChange(mapId)
  return saved
}

export async function deleteTrip(mapId, id) {
  const photos = await transaction(async (client) => {
    await lockTrip(client, mapId, id)
    const { rows } = await client.query(`
      DELETE FROM media USING trip_item_media, trip_items
      WHERE media.id = media_id AND item_id = trip_items.id AND trip_id = $1 RETURNING media.*`, [id])
    await client.query('DELETE FROM trips WHERE id = $1', [id])
    return rows
  })
  await deleteFiles(photos)
  broadcastChange(mapId)
}

// `input.index` is the place in the day. Without one it goes last.
export async function addItem(mapId, tripId, input) {
  const saved = await transaction(async (client) => {
    const trip = await lockTrip(client, mapId, tripId)
    const item = await checkItem(client, mapId, trip, input)
    const { rows: [{ count }] } = await client.query('SELECT count(*)::int AS count FROM trip_items WHERE trip_id = $1', [tripId])
    if (count >= MAX_ITEMS) throw new Refused(400, `A trip can have at most ${MAX_ITEMS} things on it.`)
    const { rows: [added] } = await client.query(`
      INSERT INTO trip_items (${ITEM_FIELDS.join(', ')}, trip_id)
      VALUES (${[...ITEM_FIELDS, 1].map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    [...ITEM_FIELDS.map((field) => item[field]), tripId])
    await putInOrder(client, added, input.index)
    return added
  })
  broadcastChange(mapId)
  return saved
}

// Send only what changed. `day` and `index` move it.
export async function changeItem(mapId, tripId, id, changes) {
  const saved = await transaction(async (client) => {
    const trip = await lockTrip(client, mapId, tripId)
    const { rows: [current] } = await client.query('SELECT * FROM trip_items WHERE id = $1 AND trip_id = $2', [id, tripId])
    if (!current) throw new Refused(404, 'That is no longer on the trip.')
    const item = await checkItem(client, mapId, trip, { ...current, ...changes })
    const { rows: [updated] } = await client.query(`
      UPDATE trip_items SET ${ITEM_FIELDS.map((field, i) => `${field} = $${i + 1}`).join(', ')}, updated_at = now()
      WHERE id = $${ITEM_FIELDS.length + 1} RETURNING *`, [...ITEM_FIELDS.map((field) => item[field]), id])
    if (updated.day !== current.day || Number.isInteger(changes?.index)) await putInOrder(client, updated, changes.index)
    return updated
  })
  broadcastChange(mapId)
  return saved
}

export async function deleteItem(mapId, tripId, id) {
  const photos = await transaction(async (client) => {
    await lockTrip(client, mapId, tripId)
    const { rows } = await client.query(`
      DELETE FROM media USING trip_item_media, trip_items
      WHERE media.id = media_id AND item_id = trip_items.id AND trip_items.id = $1 AND trip_id = $2 RETURNING media.*`, [id, tripId])
    const deleted = await client.query('DELETE FROM trip_items WHERE id = $1 AND trip_id = $2', [id, tripId])
    if (deleted.rowCount === 0) throw new Refused(404, 'That is no longer on the trip.')
    return rows
  })
  await deleteFiles(photos)
  broadcastChange(mapId)
}

export async function setFavourite(mapId, userId, locationId, isOn) {
  await transaction((client) => needPlace(client, mapId, locationId))
  if (isOn) await query('INSERT INTO favourites (location_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [locationId, userId])
  else await query('DELETE FROM favourites WHERE location_id = $1 AND user_id = $2', [locationId, userId])
  broadcastChange(mapId)
}

// Changes to one trip wait for each other, or two at once could mix up the order.
async function lockTrip(client, mapId, id) {
  const { rows: [trip] } = await client.query(`SELECT ${TRIP_COLUMNS} FROM trips WHERE id = $1 AND map_id = $2 FOR UPDATE`, [id, mapId])
  if (!trip) throw new Refused(404, 'That trip no longer exists.')
  return trip
}

async function checkItem(client, mapId, trip, input) {
  const { item, error } = cleanItem(input, trip.days)
  if (error) throw new Refused(400, error)
  if (item.location_id) await needPlace(client, mapId, item.location_id)
  return item
}

// A place of another map must not be reachable from here.
async function needPlace(client, mapId, id) {
  const { rows } = await client.query('SELECT 1 FROM locations WHERE id = $1 AND map_id = $2', [id, mapId])
  if (rows.length === 0) throw new Refused(404, 'That place no longer exists.')
}

async function putInOrder(client, item, index) {
  const { rows: others } = await client.query(`
    SELECT id FROM trip_items
    WHERE trip_id = $1 AND day IS NOT DISTINCT FROM $2 AND id <> $3 ORDER BY position, id`, [item.trip_id, item.day, item.id])
  others.splice(Number.isInteger(index) ? Math.max(index, 0) : others.length, 0, item)
  await client.query(`
    UPDATE trip_items SET position = place FROM unnest($1::int[]) WITH ORDINALITY AS wanted (item_id, place)
    WHERE id = item_id`, [others.map((other) => other.id)])
}
