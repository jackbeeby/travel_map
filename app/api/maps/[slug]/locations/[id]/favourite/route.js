import { mapApi, needId } from '../../../../../../../lib/api.js'
import { setFavourite } from '../../../../../../../lib/trips.js'

// Your own heart on a place: PUT gives it, DELETE takes it back.
const change = (isOn) => mapApi('plan', async ({ params, map, user }) => {
  await setFavourite(map.id, user.id, needId(params.id), isOn)
  return Response.json({ favourite: isOn })
})
export const PUT = change(true)
export const DELETE = change(false)
