import { api, readJson } from '../../../../lib/api.js'
import { cleanEmail, sendCode } from '../../../../lib/signIn.js'

// Sends a code: { email }. Does not tell whether there is an account.
export const POST = api(async (request) => {
  await sendCode(cleanEmail((await readJson(request))?.email))
  return Response.json({ sent: true })
})
