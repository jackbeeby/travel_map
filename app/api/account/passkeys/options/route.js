import { accountApi } from '../../../../../lib/api.js'
import { getNewPasskeyOptions } from '../../../../../lib/passkeys.js'

export const POST = accountApi(async (request, user) => Response.json(await getNewPasskeyOptions(user)))
