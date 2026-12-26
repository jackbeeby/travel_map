import { query } from '../../../lib/db.js'
import { broadcastChange } from '../../../lib/live.js'
import { cleanLocation, INSERT_SQL, toParams } from '../../../lib/locations.js'
import { MEDIA_OF_LOCATION } from '../../../lib/media.js'

export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json(await query(`SELECT *, ${MEDIA_OF_LOCATION} AS media FROM locations ORDER BY created_at DESC, id DESC`))
}

export async function POST(request) {
  const { location, error } = cleanLocation(await request.json().catch(() => null))
  if (error) return Response.json({ error }, { status: 400 })

  const [saved] = await query(INSERT_SQL, toParams(location))
  broadcastChange()
  return Response.json(saved, { status: 201 })
}
