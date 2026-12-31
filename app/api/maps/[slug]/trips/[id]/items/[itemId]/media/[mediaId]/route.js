import { mapApi, needId } from '../../../../../../../../../../lib/api.js'
import { broadcastChange } from '../../../../../../../../../../lib/live.js'
import { deleteItemMedia } from '../../../../../../../../../../lib/media.js'
import { Refused } from '../../../../../../../../../../lib/refused.js'

const GONE = 'That photo no longer exists.'

export const DELETE = mapApi('plan', async ({ params, map }) => {
  const [tripId, itemId, id] = [params.id, params.itemId, params.mediaId].map((text) => needId(text, GONE))
  if (!(await deleteItemMedia(map.id, tripId, itemId, id))) throw new Refused(404, GONE)
  broadcastChange(map.id)
  return Response.json({ id })
})
