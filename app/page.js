import MapPage from '../components/MapPage.js'
import SignIn from '../components/SignIn.js'
import { getMainMap } from '../lib/maps.js'
import { getUser } from '../lib/session.js'

// Pages depend on who asks, and on .env, so they are never made in advance.
export const dynamic = 'force-dynamic'

// Your main map, or signing in.
export default async function HomePage() {
  const user = await getUser()
  if (!user) return <SignIn next="/" />
  return <MapPage map={await getMainMap(user)} user={user} />
}
