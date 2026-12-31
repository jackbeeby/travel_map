import { mapApi, needId, readJson } from '../../../../../../lib/api.js'
import { changeTrip, deleteTrip } from '../../../../../../lib/trips.js'

const GONE = 'That trip no longer exists.'

// Send only the fields that changed.
export const PATCH = mapApi('plan', async ({ request, params, map }) =>
  Response.json(await changeTrip(map.id, needId(params.id, GONE), await readJson(request))))

export const DELETE = mapApi('plan', async ({ params, map }) => {
  const id = needId(params.id, GONE)
  await deleteTrip(map.id, id)
  return Response.json({ id })
})
