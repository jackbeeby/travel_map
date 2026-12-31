import { mapApi, needId } from '../../../../../../../lib/api.js'
import { query } from '../../../../../../../lib/db.js'
import { Refused } from '../../../../../../../lib/refused.js'
import { getLink } from '../../../../../../../lib/storage.js'

const KEYS = { file: 'file_key', thumb: 'thumb_key' }

// …/media/12/file and …/media/12/thumb. Sends the browser on to the storage, which also
// handles jumping to another moment in a video.
export const GET = mapApi('look', async ({ params, map, role }) => {
  const column = Object.hasOwn(KEYS, params.file) && KEYS[params.file]
  if (!column) throw new Refused(404, 'Not found')
  const [item] = await query(`
    SELECT ${column} AS key, EXISTS (SELECT 1 FROM trip_item_media WHERE media_id = media.id) AS is_on_note
    FROM media WHERE id = $1 AND map_id = $2`, [needId(params.id, 'Not found'), map.id])
  // Notes on a trip can hold tickets and bookings, so only members see their photos.
  if (!item?.key || (item.is_on_note && role === 'visitor')) throw new Refused(404, 'Not found')
  // Remembered for a shorter time than the link works.
  return new Response(null, { status: 302, headers: { Location: await getLink(item.key), 'Cache-Control': 'private, max-age=1800' } })
})
