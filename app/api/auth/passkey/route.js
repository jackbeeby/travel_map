import { api, readJson } from '../../../../lib/api.js'
import { checkPasskey } from '../../../../lib/passkeys.js'
import { startSession } from '../../../../lib/session.js'

// Signs in with what the browser answered to the options.
export const POST = api(async (request) => {
  await startSession(await checkPasskey(await readJson(request)))
  return Response.json({ signedIn: true })
})
