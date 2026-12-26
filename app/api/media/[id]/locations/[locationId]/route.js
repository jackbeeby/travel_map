import { readId } from '../../../../../../lib/ids.js'
import { broadcastChange } from '../../../../../../lib/live.js'
import { linkMedia, unlinkMedia } from '../../../../../../lib/media.js'

const notFound = () => Response.json({ error: 'That place or video no longer exists.' }, { status: 404 })

async function readIds(params) {
  const { id, locationId } = await params
  return [readId(id), readId(locationId)]
}

// Shows a video at a place as well.
export async function PUT(request, { params }) {
  const [id, locationId] = await readIds(params)
  if (id === null || locationId === null || !(await linkMedia(id, locationId))) return notFound()
  broadcastChange()
  return Response.json({ id })
}

// Takes a photo or video off a place.
export async function DELETE(request, { params }) {
  const [id, locationId] = await readIds(params)
  if (id === null || locationId === null) return notFound()
  await unlinkMedia(id, locationId)
  broadcastChange()
  return Response.json({ id })
}
