import { mapApi, needId } from '../../../../../../../lib/api.js'
import { broadcastChange } from '../../../../../../../lib/live.js'
import { convertWaiting, downloadLinked } from '../../../../../../../lib/media.js'
import { Refused } from '../../../../../../../lib/refused.js'
import { hasStorage } from '../../../../../../../lib/storage.js'

const GONE = 'This reel is gone, or already downloaded.'

// Saves our own copy of a reel from Instagram, in the background.
export const POST = mapApi('edit', async ({ params, map }) => {
  if (!hasStorage) throw new Refused(503, 'There is no storage for photos and videos yet. See docs/STORAGE.md.')
  const id = needId(params.id, GONE)
  if (!(await downloadLinked(map.id, id))) throw new Refused(404, GONE)
  broadcastChange(map.id)
  convertWaiting()
  return Response.json({ id }, { status: 202 })
})
