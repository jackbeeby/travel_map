import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { BadFile, convert, downloadReel } from './convert.js'
import { query, transaction } from './db.js'
import { getFirstMapId } from './firstMap.js'
import { broadcastChange } from './live.js'
import { deleteFile, putFile } from './storage.js'

// Photos and videos: adding them, linking them to places, and converting them one
// at a time in the background. The table `media` is also the queue, so work that
// was not finished goes on after a restart.

const WORK_DIR = process.env.WORK_DIR || join(tmpdir(), 'travel-map')
const MAX_SIZE = 1024 * 1024 * 1024 // 1 GB
const MAX_ATTEMPTS = 5

// What a browser gets to know about a photo or video.
const PUBLIC = `json_build_object(
  'id', media.id, 'kind', media.kind, 'status', media.status, 'is_reel', media.is_reel,
  'caption', media.caption, 'error', media.error, 'link', media.link)`

// For a query on `locations`: its photos and videos, oldest first.
export const MEDIA_OF_LOCATION = `coalesce((
  SELECT json_agg(${PUBLIC} ORDER BY location_media.created_at, media.id)
  FROM location_media JOIN media ON media.id = location_media.media_id
  WHERE location_media.location_id = locations.id), '[]')`

// The same for a query on `trip_items`. The photos of a note are only for members, so
// nothing below may put them on a place. NOT_ON_NOTE keeps them out.
export const MEDIA_OF_ITEM = `coalesce((
  SELECT json_agg(${PUBLIC} ORDER BY trip_item_media.created_at, media.id)
  FROM trip_item_media JOIN media ON media.id = trip_item_media.media_id
  WHERE trip_item_media.item_id = trip_items.id), '[]')`
const NOT_ON_NOTE = 'NOT EXISTS (SELECT 1 FROM trip_item_media WHERE media_id = media.id)'

/* --- Adding and linking --- */

// Reels that are not on a place yet, newest first.
export async function getInbox(mapId) {
  const rows = await query(`
    SELECT ${PUBLIC} AS item FROM media
    WHERE map_id = $1 AND is_reel AND NOT EXISTS (SELECT 1 FROM location_media WHERE media_id = media.id)
    ORDER BY id DESC`, [mapId])
  return rows.map((row) => row.item)
}

// Saves an upload and queues it: for a place, for a note on a trip, or for the inbox
// without either. Returns null when the place or note does not exist.
export async function addUpload(body, mapId, { locationId, tripId, itemId } = {}) {
  await mkdir(WORK_DIR, { recursive: true })
  const origin = randomUUID()
  const path = join(WORK_DIR, origin)
  try {
    await writeStream(body, path)
    const item = await transaction(async (client) => {
      if (locationId) {
        // The lock keeps the place from being deleted in the meantime.
        const place = await client.query('SELECT id FROM locations WHERE id = $1 AND map_id = $2 FOR SHARE', [locationId, mapId])
        if (place.rows.length === 0) return null
      }
      if (itemId) {
        const note = await client.query(`
          SELECT trip_items.id FROM trip_items JOIN trips ON trips.id = trip_id
          WHERE trip_items.id = $1 AND trip_id = $2 AND map_id = $3 AND kind = 'note' FOR SHARE`, [itemId, tripId, mapId])
        if (note.rows.length === 0) return null
      }
      const added = await client.query('INSERT INTO media (origin, is_reel, map_id) VALUES ($1, $2, $3) RETURNING id', [origin, !locationId && !itemId, mapId])
      const { id } = added.rows[0]
      if (locationId) await client.query('INSERT INTO location_media (location_id, media_id) VALUES ($1, $2)', [locationId, id])
      if (itemId) await client.query('INSERT INTO trip_item_media (item_id, media_id) VALUES ($1, $2)', [itemId, id])
      return { id }
    })
    if (!item) await rm(path, { force: true })
    return item
  } catch (error) {
    await rm(path, { force: true })
    throw error
  }
}

// Adds a reel that was sent to us, to the first map: there is one Instagram account.
// The same one twice is ignored, unless the first time
// went wrong. With a `link` there is nothing to convert until someone downloads it.
// `error` is for one that arrived without its video.
export async function addReel({ sourceId, url, link, caption, error }) {
  const mapId = await getFirstMapId()
  if (!mapId) throw new Error('There is no map yet for the reels.')
  const status = link ? 'linked' : error ? 'failed' : 'waiting'
  await query(`
    INSERT INTO media (source_id, origin, link, caption, error, status, map_id, is_reel) VALUES ($1, $2, $3, $4, $5, $6, $7, true)
    ON CONFLICT (source_id) DO UPDATE
    SET origin = excluded.origin, link = excluded.link, status = excluded.status, error = excluded.error, attempts = 0, retry_at = now()
    WHERE media.status = 'failed'`,
  [sourceId, url, link, caption, error, status, mapId])
  broadcastChange(mapId)
}

// Queues making our own copy of a reel. Returns false when there is nothing to download.
export async function downloadLinked(mapId, id) {
  const queued = await query(`
    UPDATE media SET status = 'waiting', origin = link, error = '', attempts = 0, retry_at = now()
    WHERE id = $1 AND map_id = $2 AND status = 'linked' RETURNING id`, [id, mapId])
  return queued.length > 0
}

// Returns false when the place or the video is not on this map.
export async function linkMedia(mapId, id, locationId) {
  return transaction(async (client) => {
    const { rows } = await client.query(`
      SELECT 1 FROM locations JOIN media ON media.map_id = locations.map_id
      WHERE locations.id = $1 AND media.id = $2 AND locations.map_id = $3 AND ${NOT_ON_NOTE} FOR SHARE`, [locationId, id, mapId])
    if (rows.length === 0) return false
    await client.query('INSERT INTO location_media (location_id, media_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [locationId, id])
    return true
  })
}

// A reel goes back to the inbox when no place uses it any more. Others are deleted.
export async function unlinkMedia(mapId, id, locationId) {
  const unused = await transaction(async (client) => {
    const removed = await client.query(`
      DELETE FROM location_media USING locations
      WHERE location_id = $1 AND media_id = $2 AND locations.id = location_id AND map_id = $3`, [locationId, id, mapId])
    return removed.rowCount > 0 ? deleteUnused(client, [id]) : []
  })
  await deleteFiles(unused)
}

export async function deleteMedia(mapId, id) {
  const deleted = await query(`DELETE FROM media WHERE id = $1 AND map_id = $2 AND ${NOT_ON_NOTE} RETURNING *`, [id, mapId])
  await deleteFiles(deleted)
  return deleted.length > 0
}

// Deletes a photo of a note. Returns false when it is not there.
export async function deleteItemMedia(mapId, tripId, itemId, id) {
  const deleted = await query(`
    DELETE FROM media USING trip_item_media, trip_items
    WHERE media.id = $1 AND media_id = media.id AND item_id = $2 AND trip_items.id = item_id AND trip_id = $3 AND map_id = $4
    RETURNING media.*`, [id, itemId, tripId, mapId])
  await deleteFiles(deleted)
  return deleted.length > 0
}

// Deletes places, with the photos and videos that only they used. Returns how many.
export async function deleteLocations(mapId, ids) {
  const { count, unused } = await transaction(async (client) => {
    const linked = await client.query(`
      SELECT DISTINCT media_id FROM location_media JOIN locations ON locations.id = location_id
      WHERE location_id = ANY($1) AND map_id = $2`, [ids, mapId])
    const deleted = await client.query('DELETE FROM locations WHERE id = ANY($1) AND map_id = $2', [ids, mapId])
    return { count: deleted.rowCount, unused: await deleteUnused(client, linked.rows.map((row) => row.media_id)) }
  })
  await deleteFiles(unused)
  return count
}

async function deleteUnused(client, ids) {
  const { rows } = await client.query(`
    DELETE FROM media
    WHERE id = ANY($1) AND NOT is_reel AND NOT EXISTS (SELECT 1 FROM location_media WHERE media_id = media.id)
    RETURNING *`, [ids])
  return rows
}

export async function deleteFiles(items) {
  for (const { file_key, thumb_key, origin } of items) {
    if (origin && !isLink(origin)) await rm(join(WORK_DIR, origin), { force: true })
    for (const key of [file_key, thumb_key].filter(Boolean)) {
      // The place or video is already gone, so a file left behind is no reason to stop.
      await deleteFile(key).catch((error) => console.error(`Could not delete ${key}:`, error.message))
    }
  }
}

/* --- Converting --- */

const queue = (globalThis.mediaQueue ??= { isBusy: false, runAgain: false })

// Call this after adding something. It does not need to be waited for.
export async function convertWaiting() {
  queue.runAgain = true
  if (queue.isBusy) return
  queue.isBusy = true
  try {
    while (queue.runAgain) {
      queue.runAgain = false
      for (let item = await takeNext(); item; item = await takeNext()) await convertItem(item)
    }
  } catch (error) {
    console.error('Converting stopped:', error.message)
    setTimeout(convertWaiting, 60000)
  }
  queue.isBusy = false
}

// For when the app starts: what was being converted has to start again.
export async function resumeConverting() {
  try {
    await query(`UPDATE media SET status = 'waiting', retry_at = now() WHERE status = 'converting'`)
    await convertWaiting()
  } catch (error) {
    console.error('Could not look for videos to convert:', error.message)
    setTimeout(resumeConverting, 60000)
  }
}

async function takeNext() {
  const [item] = await query(`
    UPDATE media SET status = 'converting', attempts = attempts + 1
    WHERE id = (SELECT id FROM media WHERE status = 'waiting' AND retry_at <= now() ORDER BY id LIMIT 1)
    RETURNING *`)
  return item
}

async function convertItem(item) {
  const path = join(WORK_DIR, isLink(item.origin) ? randomUUID() : item.origin)
  let made
  try {
    if (item.attempts > MAX_ATTEMPTS) throw new BadFile('This could not be converted.')
    if (item.link) await downloadPage(item.link, path)
    else if (isLink(item.origin)) await download(item.origin, path)
    made = await convert(path)
    const name = `media/${item.id}-${randomUUID()}`
    const keys = [`${name}${made.kind === 'image' ? '.jpg' : '.mp4'}`, `${name}-thumb.jpg`]
    await putFile(keys[0], made.file, made.type)
    await putFile(keys[1], made.thumb, 'image/jpeg')
    const saved = await query(
      `UPDATE media SET status = 'ready', kind = $2, file_key = $3, thumb_key = $4, origin = '', error = '' WHERE id = $1 RETURNING id`,
      [item.id, made.kind, ...keys],
    )
    // It was deleted while we were busy.
    if (saved.length === 0) await deleteFiles([{ file_key: keys[0], thumb_key: keys[1] }])
    console.log(`Converted ${item.id}: ${made.kind} is ready`)
    await rm(path, { force: true })
  } catch (error) {
    console.error(`Converting ${item.id} failed:`, error.message)
    const isFinal = error instanceof BadFile || item.attempts >= MAX_ATTEMPTS
    // A reel that could not be downloaded still has its player.
    const status = !isFinal ? 'waiting' : item.link ? 'linked' : 'failed'
    await query(
      `UPDATE media SET status = $2, error = $3, retry_at = now() + make_interval(mins => $4) WHERE id = $1`,
      [item.id, status, isFinal ? error.message : '', item.attempts],
    )
    if (isFinal || isLink(item.origin)) await rm(path, { force: true })
    if (!isFinal) setTimeout(convertWaiting, item.attempts * 60000 + 1000)
  } finally {
    for (const file of [`${path}.jpg`, `${path}.mp4`, `${path}.thumb.jpg`]) await rm(file, { force: true })
    broadcastChange(item.map_id)
  }
}

async function downloadPage(link, path) {
  const folder = `${path}-download` // of its own, as unfinished parts can stay behind
  await mkdir(folder, { recursive: true })
  try {
    await rename(await downloadReel(link, folder), path)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

async function download(url, path) {
  await mkdir(WORK_DIR, { recursive: true })
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5 * 60 * 1000) })
  if ([401, 403, 404, 410].includes(response.status)) throw new BadFile('The link to this video no longer works. Send it again.')
  if (!response.ok) throw new Error(`The download answered ${response.status}`)
  const type = response.headers.get('content-type') || 'unknown'
  const { host, pathname } = new URL(response.url) // the rest of the link is secret
  console.log(`Downloading ${type} from ${host}${pathname}`)
  if (type.startsWith('text/html')) {
    await response.body.cancel()
    throw new BadFile('The link leads to a web page instead of a video. Save the reel yourself and add it with "Add a video".')
  }
  await writeStream(response.body, path)
}

export class TooLarge extends BadFile {}

async function writeStream(body, path) {
  let size = 0
  await pipeline(
    Readable.fromWeb(body),
    async function* limitSize(chunks) {
      for await (const chunk of chunks) {
        size += chunk.length
        if (size > MAX_SIZE) throw new TooLarge('Files can be at most 1 GB.')
        yield chunk
      }
    },
    createWriteStream(path),
  )
}

function isLink(origin) {
  return origin.startsWith('https://')
}
