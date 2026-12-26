import { query } from '../../../../lib/db.js'
import { broadcastChange } from '../../../../lib/live.js'
import { cleanLocation, toParams, UPDATE_SQL } from '../../../../lib/locations.js'

const notFound = () => Response.json({ error: 'That place no longer exists.' }, { status: 404 })

async function readId(params) {
  const { id } = await params
  return /^\d{1,9}$/.test(id) ? Number(id) : null
}

// Replaces the whole location, so send every field.
export async function PUT(request, { params }) {
  const id = await readId(params)
  if (id === null) return notFound()
  const { location, error } = cleanLocation(await request.json().catch(() => null))
  if (error) return Response.json({ error }, { status: 400 })

  const [saved] = await query(UPDATE_SQL, [...toParams(location), id])
  if (!saved) return notFound()
  broadcastChange()
  return Response.json(saved)
}

export async function DELETE(request, { params }) {
  const id = await readId(params)
  if (id === null) return notFound()
  const [deleted] = await query('DELETE FROM locations WHERE id = $1 RETURNING id', [id])
  if (!deleted) return notFound()
  broadcastChange()
  return Response.json(deleted)
}
