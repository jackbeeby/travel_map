import { api } from '../../../../lib/api.js'
import { endSession } from '../../../../lib/session.js'

// Signs out.
export const DELETE = api(async () => {
  await endSession()
  return Response.json({ signedOut: true })
})
