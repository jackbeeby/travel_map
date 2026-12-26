import { readId } from '../../../../lib/ids.js'
import { broadcastChange } from '../../../../lib/live.js'
import { deleteMedia } from '../../../../lib/media.js'

// Deletes a photo or video for good, also from every place that uses it.
export async function DELETE(request, { params }) {
  const id = readId((await params).id)
  if (id === null || !(await deleteMedia(id))) {
    return Response.json({ error: 'That video no longer exists.' }, { status: 404 })
  }
  broadcastChange()
  return Response.json({ id })
}
