import { readId } from './ids.js'
import { canEdit, findMap, getRole } from './maps.js'
import { Refused } from './refused.js'
import { getUser, getVisitorId } from './session.js'

// What every API route has in common. The routes themselves only say what to do.

// `work(request, params)` returns a Response, or throws Refused.
export const api = (work) => async (request, { params }) => {
  try {
    // Another website must not use the cookies of someone who is signed in here.
    const from = request.headers.get('sec-fetch-site')
    if (request.method !== 'GET' && (from === 'cross-site' || from === 'same-site')) throw new Refused(403, 'That is not allowed from another website.')
    return await work(request, await params)
  } catch (error) {
    if (error instanceof Refused) return Response.json({ error: error.message }, { status: error.status })
    throw error
  }
}

// For signed in people only: `work(request, user, params)`.
export const accountApi = (work) => api(async (request, params) => {
  const user = await getUser()
  if (!user) throw new Refused(401, 'Sign in first.')
  return work(request, user, params)
})

// For /api/maps/[slug]/…. `need` is what someone must be allowed to do: look, edit,
// clean or plan (both for members and the owner) or own. `work` gets { request, params, map, user, role }.
export const mapApi = (need, work) => api(async (request, { slug, ...params }) => {
  const [map, user] = await Promise.all([findMap(slug), getUser()])
  if (!map) throw new Refused(404, 'That map no longer exists, or has another address now.')
  const role = await getRole(map, user)
  const isAllowed = {
    look: true, // knowing the address is enough
    edit: canEdit(map, role),
    clean: role !== 'visitor',
    plan: role !== 'visitor',
    own: role === 'owner',
  }[need]
  if (!isAllowed) throw new Refused(user ? 403 : 401, user ? 'Only members of this map can do that.' : 'Sign in as a member of this map to do that.')
  return work({ request, params, map, user, role })
})

// Who a new place is from.
export async function getAuthor(user) {
  return user ? { userId: user.id } : { visitorId: await getVisitorId() }
}

export const readJson = (request) => request.json().catch(() => null)

export function needId(text, message = 'That place no longer exists.') {
  const id = readId(text)
  if (id === null) throw new Refused(404, message)
  return id
}
