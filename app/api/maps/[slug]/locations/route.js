import { getAuthor, mapApi, readJson } from '../../../../../lib/api.js'
import { addPlace, deletePlaces, getPlaces } from '../../../../../lib/mapPlaces.js'
import { Refused } from '../../../../../lib/refused.js'

export const dynamic = 'force-dynamic'

export const GET = mapApi('look', async ({ map }) => Response.json(await getPlaces(map.id)))

export const POST = mapApi('edit', async ({ request, map, user }) => {
  const place = await addPlace(map.id, await getAuthor(user), await readJson(request))
  return Response.json(place, { status: 201 })
})

// Deletes many at once: { ids: [...] }. For cleaning up what visitors added.
export const DELETE = mapApi('clean', async ({ request, map }) => {
  const ids = (await readJson(request))?.ids
  if (!Array.isArray(ids) || ids.length > 5000 || !ids.every((id) => Number.isInteger(id) && id > 0 && id < 2 ** 31)) {
    throw new Refused(400, 'Choose which places to delete.')
  }
  return Response.json({ deleted: await deletePlaces(map.id, ids) })
})
