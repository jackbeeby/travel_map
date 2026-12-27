import { accountApi } from '../../../../../lib/api.js'
import { query } from '../../../../../lib/db.js'

export const DELETE = accountApi(async (request, user, { id }) => {
  await query('DELETE FROM passkeys WHERE id = $1 AND user_id = $2', [id, user.id])
  return Response.json({ id })
})
