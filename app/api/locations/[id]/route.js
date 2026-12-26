import { transaction } from '../../../../lib/db.js'
import { readId } from '../../../../lib/ids.js'
import { broadcastChange } from '../../../../lib/live.js'
import { cleanLocation, toParams, UPDATE_SQL } from '../../../../lib/locations.js'
import { deleteLocation } from '../../../../lib/media.js'

const notFound = () => Response.json({ error: 'That place no longer exists.' }, { status: 404 })

// Send only the fields that changed. The others stay as they are, so two people can
// edit different things about the same place.
export async function PATCH(request, { params }) {
  const id = readId((await params).id)
  if (id === null) return notFound()
  const changes = await request.json().catch(() => null)

  const result = await transaction(async (client) => {
    // FOR UPDATE makes a second save of this place wait for this one.
    const current = await client.query('SELECT * FROM locations WHERE id = $1 FOR UPDATE', [id])
    if (current.rows.length === 0) return null
    const { location, error } = cleanLocation({ ...current.rows[0], ...changes })
    if (error) return { error }
    const updated = await client.query(UPDATE_SQL, [...toParams(location), id])
    return { saved: updated.rows[0] }
  })

  if (!result) return notFound()
  if (result.error) return Response.json({ error: result.error }, { status: 400 })
  broadcastChange()
  return Response.json(result.saved)
}

export async function DELETE(request, { params }) {
  const id = readId((await params).id)
  if (id === null || !(await deleteLocation(id))) return notFound()
  broadcastChange()
  return Response.json({ id })
}
