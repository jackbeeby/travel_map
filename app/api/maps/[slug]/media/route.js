import { mapApi, needId } from '../../../../../lib/api.js'
import { broadcastChange } from '../../../../../lib/live.js'
import { addUpload, convertWaiting, getInbox, TooLarge } from '../../../../../lib/media.js'
import { Refused } from '../../../../../lib/refused.js'
import { hasStorage } from '../../../../../lib/storage.js'

export const dynamic = 'force-dynamic'

// The reels that are not on a place yet.
export const GET = mapApi('look', async ({ map }) => Response.json(await getInbox(map.id)))

// The body is the file itself. ?location= says which place it is for; without it,
// the file goes to the inbox.
export const POST = mapApi('edit', async ({ request, map }) => {
  if (!hasStorage) throw new Refused(503, 'There is no storage for photos and videos yet. See docs/STORAGE.md.')
  if (!request.body) throw new Refused(400, 'Choose a file.')
  const location = new URL(request.url).searchParams.get('location')
  try {
    const item = await addUpload(request.body, map.id, location && needId(location))
    if (!item) throw new Refused(404, 'That place no longer exists.')
    broadcastChange(map.id)
    convertWaiting()
    return Response.json(item, { status: 201 })
  } catch (error) {
    if (error instanceof TooLarge) throw new Refused(413, error.message)
    throw error
  }
})
