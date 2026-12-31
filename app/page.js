import ChooseMap from '../components/ChooseMap.js'
import MapPage from '../components/MapPage.js'
import SignIn from '../components/SignIn.js'
import { getMainMap, getMapsOf } from '../lib/maps.js'
import { getUser } from '../lib/session.js'

// Pages depend on who asks, and on .env, so they are never made in advance.
export const dynamic = 'force-dynamic'

// Your map, choosing one, or signing in.
export default async function HomePage() {
  const user = await getUser()
  if (!user) return <SignIn next="/" />
  const map = await getMainMap(user)
  if (!map) return <ChooseMap email={user.email} maps={await getMapsOf(user)} />
  return <MapPage map={map} user={user} />
}
