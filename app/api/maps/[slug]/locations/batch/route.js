import { getAuthor, mapApi, readJson } from '../../../../../../lib/api.js'
import { addPlaces } from '../../../../../../lib/mapPlaces.js'

// Adds many places at once: { locations: [...] }.
export const POST = mapApi('edit', async ({ request, map, user }) => {
  const rows = (await readJson(request))?.locations
  return Response.json({ added: await addPlaces(map.id, await getAuthor(user), rows) }, { status: 201 })
})
