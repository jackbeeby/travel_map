import { mapApi, needId, readJson } from '../../../../../../lib/api.js'
import { changePlace, deletePlaces } from '../../../../../../lib/mapPlaces.js'
import { Refused } from '../../../../../../lib/refused.js'

// Send only the fields that changed.
export const PATCH = mapApi('edit', async ({ request, params, map }) =>
  Response.json(await changePlace(map.id, needId(params.id), await readJson(request))))

export const DELETE = mapApi('edit', async ({ params, map }) => {
  const id = needId(params.id)
  if ((await deletePlaces(map.id, [id])) === 0) throw new Refused(404, 'That place no longer exists.')
  return Response.json({ id })
})
