import { canEdit, getRole } from '../lib/maps.js'
import { hasStorage } from '../lib/storage.js'
import TravelMap from './TravelMap.js'

// Opens a map for someone. `user` is null without an account.
export default async function MapPage({ map, user, startImport = false }) {
  const role = await getRole(map, user)
  return (
    <TravelMap
      key={map.slug}
      map={{ slug: map.slug, name: map.name }}
      canEdit={canEdit(map, role)}
      isMember={role !== 'visitor'}
      apiKey={process.env.GOOGLE_MAPS_API_KEY || ''}
      mapId={process.env.GOOGLE_MAP_ID || 'DEMO_MAP_ID'}
      hasStorage={hasStorage}
      startImport={startImport}
    />
  )
}
