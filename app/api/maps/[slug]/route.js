import { mapApi, readJson } from '../../../../lib/api.js'
import { changeMap } from '../../../../lib/maps.js'

// Changes the name, address (slug) or is_public.
export const PATCH = mapApi('own', async ({ request, map }) => Response.json(await changeMap(map, await readJson(request))))
