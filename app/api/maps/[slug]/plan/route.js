import { mapApi } from '../../../../../lib/api.js'
import { getPlan } from '../../../../../lib/trips.js'

export const dynamic = 'force-dynamic'

// Trips, hearts and statuses, for members only.
export const GET = mapApi('plan', async ({ map, user }) => Response.json(await getPlan(map, user)))
