import { accountApi, readJson } from '../../../lib/api.js'
import { createMap } from '../../../lib/maps.js'

// Makes a new private map: { name }.
export const POST = accountApi(async (request, user) => {
  const { slug, name } = await createMap(user, (await readJson(request))?.name)
  return Response.json({ slug, name }, { status: 201 })
})
