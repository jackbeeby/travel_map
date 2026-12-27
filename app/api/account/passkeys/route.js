import { accountApi, readJson } from '../../../../lib/api.js'
import { savePasskey } from '../../../../lib/passkeys.js'

// Saves what the browser answered to the options.
export const POST = accountApi(async (request, user) => {
  await savePasskey(user, await readJson(request))
  return Response.json({ saved: true }, { status: 201 })
})
