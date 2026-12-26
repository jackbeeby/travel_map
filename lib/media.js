import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { BadFile, convert, downloadReel } from './convert.js'
import { query, transaction } from './db.js'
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

/* --- Adding and linking --- */

// Reels that are not on a place yet, newest first.
export async function getInbox() {
  const rows = await query(`
    SELECT ${PUBLIC} AS item FROM media
    WHERE is_reel AND NOT EXISTS (SELECT 1 FROM location_media WHERE media_id = media.id)
    ORDER BY id DESC`)
  return rows.map((row) => row.item)
}

// Saves an upload and queues it: for a place, or for the inbox without one.
// Returns null when the place does not exist.
export async function addUpload(body, locationId) {
  await mkdir(WORK_DIR, { recursive: true })
  const origin = randomUUID()
  const path = join(WORK_DIR, origin)
  try {
    await writeStream(body, path)
    const item = await transaction(async (client) => {
      if (locationId) {
        // The lock keeps the place from being deleted in the meantime.
        const place = await client.query('SELECT id FROM locations WHERE id = $1 FOR SHARE', [locationId])
        if (place.rows.length === 0) return null
      }
      const added = await client.query('INSERT INTO media (origin, is_reel) VALUES ($1, $2) RETURNING id', [origin, !locationId])
      const { id } = added.rows[0]
      if (locationId) await client.query('INSERT INTO location_media (location_id, media_id) VALUES ($1, $2)', [locationId, id])
      return { id }
    })
    if (!item) await rm(path, { force: true })
    return item
  } catch (error) {
    await rm(path, { force: true })
    throw error
  }
}

// Adds a reel that was sent to us. The same one twice is ignored, unless the first time
// went wrong. With a `link` there is nothing to convert until someone downloads it.
// `error` is for one that arrived without its video.
export async function addReel({ sourceId, url, link, caption, error }) {
  const status = link ? 'linked' : error ? 'failed' : 'waiting'
  await query(`
    INSERT INTO media (source_id, origin, link, caption, error, status, is_reel) VALUES ($1, $2, $3, $4, $5, $6, true)
    ON CONFLICT (source_id) DO UPDATE
    SET origin = excluded.origin, link = excluded.link, status = excluded.status, error = excluded.error, attempts = 0, retry_at = now()
    WHERE media.status = 'failed'`,
  [sourceId, url, link, caption, error, status])
}

// Queues making our own copy of a reel. Returns false when there is nothing to download.
export async function downloadLinked(id) {
  const queued = await query(`
    UPDATE media SET status = 'waiting', origin = link, error = '', attempts = 0, retry_at = now()
    WHERE id = $1 AND status = 'linked' RETURNING id`, [id])
  return queued.length > 0
}

// Returns false when the place or the video does not exist.
export async function linkMedia(id, locationId) {
  try {
    await query('INSERT INTO location_media (location_id, media_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [locationId, id])
    return true
  } catch (error) {
    if (error.code === '23503') return false // a foreign key points to nothing
    throw error
  }
}

// A reel goes back to the inbox when no place uses it any more. Others are deleted.
export async function unlinkMedia(id, locationId) {
  const unused = await transaction(async (client) => {
    await client.query('DELETE FROM location_media WHERE location_id = $1 AND media_id = $2', [locationId, id])
    return deleteUnused(client, [id])
  })
  await deleteFiles(unused)
}

export async function deleteMedia(id) {
  const deleted = await query('DELETE FROM media WHERE id = $1 RETURNING *', [id])
  await deleteFiles(deleted)
  return deleted.length > 0
}

// Deletes a place, with the photos and videos that only it used.
export async function deleteLocation(id) {
  const { found, unused } = await transaction(async (client) => {
    const linked = await client.query('SELECT media_id FROM location_media WHERE location_id = $1', [id])
    const deleted = await client.query('DELETE FROM locations WHERE id = $1', [id])
    return { found: deleted.rowCount > 0, unused: await deleteUnused(client, linked.rows.map((row) => row.media_id)) }
  })
  await deleteFiles(unused)
  return found
}

async function deleteUnused(client, ids) {
  const { rows } = await client.query(`
    DELETE FROM media
    WHERE id = ANY($1) AND NOT is_reel AND NOT EXISTS (SELECT 1 FROM location_media WHERE media_id = media.id)
    RETURNING *`, [ids])
  return rows
}

async function deleteFiles(items) {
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
    broadcastChange()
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
