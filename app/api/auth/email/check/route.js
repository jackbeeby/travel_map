import { api, readJson } from '../../../../../lib/api.js'
import { startSession } from '../../../../../lib/session.js'
import { checkCode, cleanEmail } from '../../../../../lib/signIn.js'

// Signs in, or makes the account: { email, code }.
export const POST = api(async (request) => {
  const { email, code } = (await readJson(request)) || {}
  const user = await checkCode(cleanEmail(email), code)
  await startSession(user.id)
  return Response.json({ name: user.name })
})
