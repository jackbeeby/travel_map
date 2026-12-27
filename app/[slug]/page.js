import { redirect } from 'next/navigation'
import MapPage from '../../components/MapPage.js'
import { findMap } from '../../lib/maps.js'
import { getUser } from '../../lib/session.js'

export const dynamic = 'force-dynamic'

// Knowing the address is enough to look, so keep it out of search engines.
export const metadata = { robots: { index: false, follow: false } }

// A map by its address, such as /mypublicmap. Other addresses open the main page.
export default async function SharedMapPage({ params, searchParams }) {
  const { slug } = await params
  const map = await findMap(slug)
  if (!map) redirect('/')
  return <MapPage map={map} user={await getUser()} startImport={Boolean((await searchParams).import)} />
}
