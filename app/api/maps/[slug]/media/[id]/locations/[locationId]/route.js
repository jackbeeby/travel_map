import { mapApi, needId } from '../../../../../../../../lib/api.js'
import { broadcastChange } from '../../../../../../../../lib/live.js'
import { linkMedia, unlinkMedia } from '../../../../../../../../lib/media.js'
import { Refused } from '../../../../../../../../lib/refused.js'

const GONE = 'That place or video no longer exists.'
const readIds = ({ id, locationId }) => [needId(id, GONE), needId(locationId, GONE)]

// Shows a video at a place as well.
export const PUT = mapApi('edit', async ({ params, map }) => {
  const [id, locationId] = readIds(params)
  if (!(await linkMedia(map.id, id, locationId))) throw new Refused(404, GONE)
  broadcastChange(map.id)
  return Response.json({ id })
})

// Takes a photo or video off a place.
export const DELETE = mapApi('edit', async ({ params, map }) => {
  const [id, locationId] = readIds(params)
  await unlinkMedia(map.id, id, locationId)
  broadcastChange(map.id)
  return Response.json({ id })
})
