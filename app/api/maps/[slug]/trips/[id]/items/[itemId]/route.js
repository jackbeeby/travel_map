import { mapApi, needId, readJson } from '../../../../../../../../lib/api.js'
import { changeItem, deleteItem } from '../../../../../../../../lib/trips.js'

const GONE = 'That is no longer on the trip.'

// Send only the fields that changed. `day` and `index` move it.
export const PATCH = mapApi('plan', async ({ request, params, map }) =>
  Response.json(await changeItem(map.id, needId(params.id, GONE), needId(params.itemId, GONE), await readJson(request))))

export const DELETE = mapApi('plan', async ({ params, map }) => {
  const id = needId(params.itemId, GONE)
  await deleteItem(map.id, needId(params.id, GONE), id)
  return Response.json({ id })
})
