import TravelMap from '../components/TravelMap.js'
import { hasStorage } from '../lib/storage.js'

// Read the key when a page is requested, not when the image is built, so that
// changing .env only needs a restart.
export const dynamic = 'force-dynamic'

export default function Page() {
  return (
    <TravelMap
      apiKey={process.env.GOOGLE_MAPS_API_KEY || ''}
      mapId={process.env.GOOGLE_MAP_ID || 'DEMO_MAP_ID'}
      hasStorage={hasStorage}
    />
  )
}
