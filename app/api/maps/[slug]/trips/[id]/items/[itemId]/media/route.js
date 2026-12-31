import { mapApi, needId } from '../../../../../../../../../lib/api.js'
import { broadcastChange } from '../../../../../../../../../lib/live.js'
import { addUpload, convertWaiting, TooLarge } from '../../../../../../../../../lib/media.js'
import { Refused } from '../../../../../../../../../lib/refused.js'
import { hasStorage, NO_STORAGE } from '../../../../../../../../../lib/storage.js'

const GONE = 'That note is no longer on the trip.'

// Adds a photo to a note. The body is the file itself.
export const POST = mapApi('plan', async ({ request, params, map }) => {
  if (!hasStorage) throw new Refused(503, NO_STORAGE)
  if (!request.body) throw new Refused(400, 'Choose a file.')
  try {
    const item = await addUpload(request.body, map.id, { tripId: needId(params.id, GONE), itemId: needId(params.itemId, GONE) })
    if (!item) throw new Refused(404, GONE)
    broadcastChange(map.id)
    convertWaiting()
    return Response.json(item, { status: 201 })
  } catch (error) {
    if (error instanceof TooLarge) throw new Refused(413, error.message)
    throw error
  }
})
