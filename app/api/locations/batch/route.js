import { transaction } from '../../../../lib/db.js'
import { broadcastChange } from '../../../../lib/live.js'
import { cleanLocation, INSERT_SQL, toParams } from '../../../../lib/locations.js'

const MAX_ROWS = 5000

// Adds many locations at once: { locations: [...] }. One bad row stops the lot,
// so an import never ends up half done.
export async function POST(request) {
  const body = await request.json().catch(() => null)
  const rows = body?.locations
  if (!Array.isArray(rows) || rows.length === 0) {
    return Response.json({ error: 'There is nothing to import.' }, { status: 400 })
  }
  if (rows.length > MAX_ROWS) {
    return Response.json({ error: `Import at most ${MAX_ROWS} places at a time.` }, { status: 400 })
  }

  const cleaned = rows.map(cleanLocation)
  const badRow = cleaned.findIndex((row) => row.error)
  if (badRow !== -1) {
    return Response.json({ error: `Row ${badRow + 1}: ${cleaned[badRow].error}` }, { status: 400 })
  }

  await transaction(async (client) => {
    for (const { location } of cleaned) await client.query(INSERT_SQL, toParams(location))
  })
  broadcastChange()
  return Response.json({ added: cleaned.length }, { status: 201 })
}
