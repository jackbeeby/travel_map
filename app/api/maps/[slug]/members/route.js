import { mapApi, readJson } from '../../../../../lib/api.js'
import { addMember, getMembers, removeMember } from '../../../../../lib/maps.js'
import { cleanEmail } from '../../../../../lib/signIn.js'

// People who can always edit the map: { email }. Both answer with the new list.
export const POST = mapApi('own', async ({ request, map }) => {
  await addMember(map, cleanEmail((await readJson(request))?.email))
  return Response.json(await getMembers(map), { status: 201 })
})

export const DELETE = mapApi('own', async ({ request, map }) => {
  await removeMember(map, cleanEmail((await readJson(request))?.email))
  return Response.json(await getMembers(map))
})
