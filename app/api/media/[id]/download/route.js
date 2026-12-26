import { readId } from '../../../../../lib/ids.js'
import { broadcastChange } from '../../../../../lib/live.js'
import { convertWaiting, downloadLinked } from '../../../../../lib/media.js'
import { hasStorage } from '../../../../../lib/storage.js'

// Saves our own copy of a reel from Instagram, in the background.
export async function POST(request, { params }) {
  if (!hasStorage) return Response.json({ error: 'There is no storage for photos and videos yet. See docs/STORAGE.md.' }, { status: 503 })
  const id = readId((await params).id)
  if (id === null || !(await downloadLinked(id))) {
    return Response.json({ error: 'This reel is gone, or already downloaded.' }, { status: 404 })
  }
  broadcastChange()
  convertWaiting()
  return Response.json({ id }, { status: 202 })
}
