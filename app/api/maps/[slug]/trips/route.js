import { mapApi, readJson } from '../../../../../lib/api.js'
import { addTrip } from '../../../../../lib/trips.js'

export const POST = mapApi('plan', async ({ request, map, user }) =>
  Response.json(await addTrip(map.id, user.id, await readJson(request)), { status: 201 }))
