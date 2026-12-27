import { redirect } from 'next/navigation'
import MapSettings from '../../../components/MapSettings.js'
import { appUrl } from '../../../lib/appUrl.js'
import { canEdit, findMap, getMembers, getRole } from '../../../lib/maps.js'
import { getUser } from '../../../lib/session.js'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Map settings', robots: { index: false, follow: false } }

export default async function MapSettingsPage({ params }) {
  const { slug } = await params
  const [map, user] = await Promise.all([findMap(slug), getUser()])
  if (!map) redirect('/')
  const role = await getRole(map, user)
  return (
    <MapSettings
      map={{ slug: map.slug, name: map.name, is_public: map.is_public }}
      role={role}
      canEdit={canEdit(map, role)}
      isSignedIn={Boolean(user)}
      isMain={user?.main_map_id === map.id}
      members={role === 'owner' ? await getMembers(map) : []}
      site={appUrl.origin}
    />
  )
}
