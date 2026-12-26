import { readId } from '../../../lib/ids.js'
import { broadcastChange } from '../../../lib/live.js'
import { addUpload, convertWaiting, getInbox, TooLarge } from '../../../lib/media.js'
import { hasStorage } from '../../../lib/storage.js'

export const dynamic = 'force-dynamic'

// The reels that are not on a place yet.
export async function GET() {
  return Response.json(await getInbox())
}

// The body is the file itself. ?location= says which place it is for; without it,
// the file goes to the inbox.
export async function POST(request) {
  if (!hasStorage) return Response.json({ error: 'There is no storage for photos and videos yet. See docs/STORAGE.md.' }, { status: 503 })
  if (!request.body) return Response.json({ error: 'Choose a file.' }, { status: 400 })
  const location = new URL(request.url).searchParams.get('location')
  const locationId = location && readId(location)

  try {
    const item = (!location || locationId) && (await addUpload(request.body, locationId))
    if (!item) return Response.json({ error: 'That place no longer exists.' }, { status: 404 })
    broadcastChange()
    convertWaiting()
    return Response.json(item, { status: 201 })
  } catch (error) {
    if (error instanceof TooLarge) return Response.json({ error: error.message }, { status: 413 })
    throw error
  }
}
