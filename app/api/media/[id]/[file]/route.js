import { query } from '../../../../../lib/db.js'
import { readId } from '../../../../../lib/ids.js'
import { getLink } from '../../../../../lib/storage.js'

const KEYS = { file: 'file_key', thumb: 'thumb_key' }

// /api/media/12/file and /api/media/12/thumb. Sends the browser on to the storage,
// which also handles jumping to another moment in a video.
export async function GET(request, { params }) {
  const { id, file } = await params
  const column = Object.hasOwn(KEYS, file) && KEYS[file]
  const [item] = column && readId(id) !== null ? await query(`SELECT ${column} AS key FROM media WHERE id = $1`, [id]) : []
  if (!item?.key) return new Response('Not found', { status: 404 })
  // Remembered for a shorter time than the link works.
  return new Response(null, { status: 302, headers: { Location: await getLink(item.key), 'Cache-Control': 'private, max-age=1800' } })
}
