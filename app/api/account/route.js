import { accountApi, readJson } from '../../../lib/api.js'
import { setMainMap } from '../../../lib/maps.js'
import { changeProfile } from '../../../lib/people.js'

// { name, initials } changes how you appear; { main_map } is the address of a map.
export const PATCH = accountApi(async (request, user) => {
  const changes = (await readJson(request)) || {}
  if (changes.main_map !== undefined) await setMainMap(user, String(changes.main_map))
  if (changes.name !== undefined) return Response.json(await changeProfile(user, changes))
  return Response.json({ saved: true })
})
