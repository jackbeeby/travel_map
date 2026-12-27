import { api } from '../../../../../lib/api.js'
import { getSignInOptions } from '../../../../../lib/passkeys.js'

export const POST = api(async () => Response.json(await getSignInOptions()))
