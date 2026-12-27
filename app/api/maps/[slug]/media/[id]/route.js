import { mapApi, needId } from '../../../../../../lib/api.js'
import { broadcastChange } from '../../../../../../lib/live.js'
import { deleteMedia } from '../../../../../../lib/media.js'
import { Refused } from '../../../../../../lib/refused.js'

const GONE = 'That video no longer exists.'

// Deletes a photo or video for good, also from every place that uses it.
export const DELETE = mapApi('edit', async ({ params, map }) => {
  const id = needId(params.id, GONE)
  if (!(await deleteMedia(map.id, id))) throw new Refused(404, GONE)
  broadcastChange(map.id)
  return Response.json({ id })
})
