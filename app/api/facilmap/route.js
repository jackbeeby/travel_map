import { getFacilMapId } from '../../../lib/importPlaces.js'

export const dynamic = 'force-dynamic'

// Downloads a map from facilmap.org. The browser cannot do this itself because
// facilmap.org does not allow requests from other websites.
export async function GET(request) {
  const id = getFacilMapId(new URL(request.url).searchParams.get('link'))
  if (!id) return Response.json({ error: 'That is not a facilmap.org map link.' }, { status: 400 })

  try {
    const response = await fetch(`https://facilmap.org/${encodeURIComponent(id)}/geojson`, {
      signal: AbortSignal.timeout(30000),
    })
    // FacilMap answers 500 with a web page when a map does not exist.
    if (!response.ok) {
      return Response.json({ error: `FacilMap has no map called "${id}". Check the link.` }, { status: 404 })
    }
    return Response.json(await response.json())
  } catch (error) {
    console.error('FacilMap download failed:', error)
    return Response.json(
      { error: 'Could not reach facilmap.org. Export the map as GeoJSON there and upload the file instead.' },
      { status: 502 },
    )
  }
}
