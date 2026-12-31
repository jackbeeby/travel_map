import { mapApi, needId, readJson } from '../../../../../../../lib/api.js'
import { addItem } from '../../../../../../../lib/trips.js'

export const POST = mapApi('plan', async ({ request, params, map }) =>
  Response.json(await addItem(map.id, needId(params.id, 'That trip no longer exists.'), await readJson(request)), { status: 201 }))
