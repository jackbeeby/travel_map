import { memo, useEffect, useRef } from 'react'
import { AdvancedMarker, ControlPosition, Map, useApiLoadingStatus, useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { getCategory } from '../lib/categories.js'
import { getPlaceById } from '../lib/places.js'
import CategoryIcon from './CategoryIcon.js'

export default function MapView({ hasKey, ...props }) {
  if (!hasKey) {
    return (
      <div className="map-message">
        <h2>Add your Google Maps key</h2>
        <p>
          Put it in the <code>.env</code> file as <code>GOOGLE_MAPS_API_KEY</code>, then restart the app.
          The README explains how to get one.
        </p>
      </div>
    )
  }
  return <GoogleMap {...props} />
}

function GoogleMap({
  mapId, locations, ready, target, selectedId, hoveredId, form, droppingPin,
  onViewChange, onSelect, onNewPlace, onMovePin, onBackgroundClick, onError,
}) {
  const map = useMap()
  const placesLibrary = useMapsLibrary('places')
  const loadingStatus = useApiLoadingStatus()
  const hasFitted = useRef(false)

  // Start with every saved place in view.
  useEffect(() => {
    if (!map || !ready || hasFitted.current) return
    hasFitted.current = true
    if (locations.length === 1) moveTo(map, { ...locations[0], zoom: 12 })
    if (locations.length > 1) map.fitBounds(getBoundsOf(locations), 60)
  }, [map, ready, locations])

  // Go wherever the search or the list asks.
  useEffect(() => {
    if (map && target) moveTo(map, target)
  }, [map, target])

  function addAt(latLng) {
    onNewPlace({ name: '', ...latLng, category: 'other', notes: '', address: '', source_url: '', google_place_id: '' })
  }

  async function handleClick(event) {
    const { placeId, latLng } = event.detail
    // Clicking one of Google's own places offers to save it.
    if (placeId && placesLibrary) {
      event.stop()
      try {
        const { location } = await getPlaceById(placesLibrary, placeId)
        onNewPlace(location)
      } catch (error) {
        onError(`Google could not open that place: ${error.message}`)
      }
      return
    }
    if (droppingPin && latLng) addAt(latLng)
    else onBackgroundClick()
  }

  if (loadingStatus === 'FAILED') {
    return (
      <div className="map-message">
        <h2>Google Maps did not load</h2>
        <p>Check your internet connection, and any ad blocker, then reload the page.</p>
      </div>
    )
  }

  const isFar = (map?.getZoom() ?? 3) < 5

  return (
    <div className={`map ${isFar ? 'far' : ''} ${droppingPin ? 'dropping' : ''}`}>
      <Map
        mapId={mapId}
        defaultCenter={{ lat: 20, lng: 10 }}
        defaultZoom={3}
        minZoom={2}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        zoomControlOptions={{ position: ControlPosition.RIGHT_BOTTOM }}
        draggableCursor={droppingPin ? 'crosshair' : undefined}
        onIdle={({ map }) => {
          if (map.getBounds()) onViewChange({ bounds: map.getBounds().toJSON(), zoom: map.getZoom() })
        }}
        onClick={handleClick}
        onContextmenu={(event) => event.detail.latLng && addAt(event.detail.latLng)}
      >
        {locations.map((location) =>
          location.id === form?.id ? null : (
            <LocationMarker
              key={location.id}
              location={location}
              highlighted={location.id === selectedId || location.id === hoveredId}
              onSelect={onSelect}
            />
          ),
        )}
        {form && (
          <AdvancedMarker
            position={{ lat: form.lat, lng: form.lng }}
            zIndex={1000}
            draggable
            onDragEnd={(event) => onMovePin({ lat: event.latLng.lat(), lng: event.latLng.lng() })}
          >
            <Pin category={form.category} className="highlighted draft" />
          </AdvancedMarker>
        )}
      </Map>
    </div>
  )
}

// memo: only the pins that changed are redrawn, which matters with hundreds.
const LocationMarker = memo(function LocationMarker({ location, highlighted, onSelect }) {
  return (
    <AdvancedMarker
      position={{ lat: location.lat, lng: location.lng }}
      title={location.name}
      zIndex={highlighted ? 999 : undefined}
      onClick={() => onSelect(location.id)}
    >
      <Pin category={location.category} className={highlighted ? 'highlighted' : ''} />
    </AdvancedMarker>
  )
})

function Pin({ category, className }) {
  return (
    <div className={`pin ${className}`} style={{ '--color': getCategory(category).color }}>
      <CategoryIcon category={category} size={18} />
    </div>
  )
}

function moveTo(map, { viewport, lat, lng, zoom }) {
  if (viewport) return map.fitBounds(viewport)
  map.setZoom(zoom)
  map.panTo({ lat, lng })
}

function getBoundsOf(locations) {
  const bounds = new google.maps.LatLngBounds()
  for (const { lat, lng } of locations) bounds.extend({ lat, lng })
  return bounds
}
