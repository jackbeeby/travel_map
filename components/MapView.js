import { useEffect, useMemo, useRef, useState } from 'react'
import { AdvancedMarker, Map, useApiLoadingStatus, useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { Minus, Plus } from 'lucide-react'
import { flyTo, getCameraFor, getDestination, stopFlight, toLatLng, toPixels } from '../lib/camera.js'
import { getCategory } from '../lib/categories.js'
import { clusterLocations, SEPARATE_ZOOM } from '../lib/clusters.js'
import { newLocation } from '../lib/locations.js'
import { getPlaceById } from '../lib/places.js'
import CategoryIcon from './CategoryIcon.js'
import MapMarkers from './MapMarkers.js'

// How far the map can be moved. North is the edge of Google's map, with blank space
// beyond it. South is around Antarctica's coast, as its inland is plain white too.
// Sideways it is one world: at exactly 180 Google would let the map repeat instead.
const WORLD = {
  latLngBounds: { north: 85.05, south: -72, west: -179.99, east: 179.99 },
}
const TILE = 256 // the width of the world at zoom 0, in pixels
const WORLD_HEIGHT = 0.793 * TILE // the part between the north and south limits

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

const NOTHING = [] // the same list every time, so nothing is redrawn for it

function GoogleMap({
  mapId, locations, ready, target, selectedId, hoveredId, form, droppingPin,
  onViewChange, onSelect, onNewPlace, onMovePin, onBackgroundClick, onError,
}) {
  const map = useMap()
  const placesLibrary = useMapsLibrary('places')
  const loadingStatus = useApiLoadingStatus()
  const hasFitted = useRef(false)
  const layer = useRef(null) // the canvas with the pins
  const pointer = useRef(null) // where the mouse or finger is, in the map
  const pinMovedAt = useRef(-Infinity) // when the pin of the form was dropped
  const [pointed, setPointed] = useState(null) // the pin under the mouse

  // Zoom out until the world just fills the map, and no further. Google's own
  // limit (strictBounds) rounds up to a whole zoom level, which cuts the world off.
  // When the map changes size, what is on it stays where it was on the screen.
  useEffect(() => {
    if (!map) return
    const div = map.getDiv()
    let before = div.getBoundingClientRect()
    limitZoom(before)
    const observer = new ResizeObserver(() => {
      const now = div.getBoundingClientRect()
      if (!now.width || !now.height) return
      const moved = {
        x: now.left + now.width / 2 - (before.left + before.width / 2),
        y: now.top + now.height / 2 - (before.top + before.height / 2),
      }
      before = now
      if (moved.x || moved.y) {
        const zoom = map.getZoom()
        const middle = toPixels(map.getCenter().toJSON(), zoom)
        map.moveCamera({ center: toLatLng({ x: middle.x + moved.x, y: middle.y + moved.y }, zoom), zoom })
      }
      limitZoom(now)
    })
    observer.observe(div)
    return () => {
      observer.disconnect()
      stopFlight(map)
    }

    function limitZoom({ width, height }) {
      if (!width || !height) return
      const minZoom = Math.max(0, Math.log2(Math.max(width / TILE, height / WORLD_HEIGHT)) + 0.001)
      if (map.getZoom() >= minZoom) return map.setOptions({ minZoom })
      // Too far out for the new size: grow smoothly, then set the limit.
      flyTo(map, { center: map.getCenter().toJSON(), zoom: minZoom }, { onEnd: () => map.setOptions({ minZoom }) })
    }
  }, [map])

  // Start with every saved place in view, if they fit.
  useEffect(() => {
    if (!map || !ready || hasFitted.current) return
    hasFitted.current = true
    if (locations.length === 0) return
    const lowest = map.get('minZoom') || 0
    let { center, zoom } = getView(map, getBoundsOf(locations), 60)
    if (zoom < lowest) {
      // They do not all fit, on a phone for example: start at the biggest group.
      const groups = clusterLocations(locations, lowest)
      center = groups.reduce((a, b) => (b.locations.length > a.locations.length ? b : a))
      zoom = lowest
    }
    map.moveCamera({ center: { lat: center.lat, lng: center.lng }, zoom: Math.min(zoom, 12) })
  }, [map, ready, locations])

  // Go wherever the search or the list asks.
  useEffect(() => {
    if (!map || !target) return
    const { viewport, padding = 0, lat, lng, zoom } = target
    flyTo(map, viewport ? getView(map, viewport, padding) : { center: { lat, lng }, zoom })
  }, [map, target])

  // Which pin is under the mouse, and where was the last tap?
  useEffect(() => {
    if (!map) return
    const div = map.getDiv()
    const read = (event) => {
      const box = div.getBoundingClientRect()
      pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top }
    }
    const onMove = (event) => {
      read(event)
      if (event.pointerType !== 'mouse' || event.buttons) return
      const found = layer.current?.find(pointer.current.x, pointer.current.y)
      setPointed((current) => (current?.locations === found?.locations ? current : found))
    }
    const clear = () => setPointed(null)
    div.addEventListener('pointerdown', read, true)
    div.addEventListener('pointermove', onMove)
    div.addEventListener('pointerleave', clear)
    div.addEventListener('wheel', clear, { passive: true })
    return () => {
      div.removeEventListener('pointerdown', read, true)
      div.removeEventListener('pointermove', onMove)
      div.removeEventListener('pointerleave', clear)
      div.removeEventListener('wheel', clear)
    }
  }, [map])

  const editingId = form?.id
  const pinned = useMemo(() => locations.filter((location) => location.id !== editingId), [locations, editingId])
  const pointedIds = useMemo(() => pointed?.locations.map((location) => location.id) || NOTHING, [pointed])

  function handleIdle({ map }) {
    const bounds = map.getBounds()
    if (bounds) onViewChange({ bounds: bounds.toJSON(), zoom: map.getZoom() })
  }

  // Zooms in until the places in a bubble come apart.
  function openBubble(places) {
    if (!form) onBackgroundClick() // an open panel would cover them
    const bounds = getBoundsOf(places)
    const isOneSpot = bounds.north - bounds.south < 0.001 && bounds.east - bounds.west < 0.001
    flyTo(map, isOneSpot ? { center: places[0], zoom: SEPARATE_ZOOM } : getView(map, bounds, 80))
  }

  function zoomBy(steps) {
    const { center, zoom } = getDestination(map)
    flyTo(map, { center, zoom: Math.min(zoom + steps, 21) })
  }

  function addAt(latLng) {
    onNewPlace(newLocation(latLng))
  }

  async function handleClick(event) {
    const { placeId, latLng } = event.detail
    // Letting go of the pin can count as a click on the map below it.
    if (performance.now() - pinMovedAt.current < 300) {
      if (placeId) event.stop()
      return
    }
    // Our own pins lie on top of Google's places, so they go first.
    const found = !droppingPin && pointer.current && layer.current?.find(pointer.current.x, pointer.current.y)
    if (found) {
      if (placeId) event.stop()
      setPointed(null)
      if (found.locations.length > 1) openBubble(found.locations)
      else onSelect(found.locations[0].id)
      return
    }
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

  return (
    <div className="map">
      <Map
        mapId={mapId}
        defaultCenter={{ lat: 20, lng: 10 }}
        defaultZoom={3}
        restriction={WORLD}
        backgroundColor="#90d5e6"
        // Vector maps can zoom in small steps, which the limit above needs.
        renderingType="VECTOR"
        isFractionalZoomEnabled
        headingInteractionEnabled={false}
        tiltInteractionEnabled={false}
        gestureHandling="greedy"
        disableDefaultUI
        draggableCursor={droppingPin ? 'crosshair' : pointed ? 'pointer' : undefined}
        onIdle={handleIdle}
        onClick={handleClick}
        onContextmenu={(event) => event.detail.latLng && addAt(event.detail.latLng)}
      >
        {map && (
          <MapMarkers
            map={map}
            layerRef={layer}
            locations={pinned}
            selectedId={selectedId}
            hoveredId={hoveredId}
            pointedIds={pointedIds}
          />
        )}
        {form && (
          <AdvancedMarker
            position={{ lat: form.lat, lng: form.lng }}
            zIndex={1000}
            draggable
            onDragEnd={(event) => {
              pinMovedAt.current = performance.now()
              onMovePin({ lat: event.latLng.lat(), lng: event.latLng.lng() })
            }}
          >
            <div className="pin" style={{ '--color': getCategory(form.category).color }}>
              <CategoryIcon category={form.category} size={18} />
            </div>
          </AdvancedMarker>
        )}
      </Map>

      {pointed && !droppingPin && (
        <div key={pointedIds.join()} className="map-label" style={{ left: pointed.x, top: pointed.y }}>
          {pointed.locations.length === 1 ? pointed.locations[0].name : `${pointed.locations.length} places`}
        </div>
      )}

      <div className="zoom-buttons">
        <button aria-label="Zoom in" onClick={() => zoomBy(1)}><Plus size={18} /></button>
        <button aria-label="Zoom out" onClick={() => zoomBy(-1)}><Minus size={18} /></button>
      </div>
    </div>
  )
}

function getView(map, bounds, padding) {
  const { offsetWidth: width, offsetHeight: height } = map.getDiv()
  return getCameraFor(bounds, { width, height }, padding)
}

export function getBoundsOf(locations) {
  // Not google.maps.LatLngBounds: it may go across the date line, which is the map's edge.
  const lats = locations.map((location) => location.lat)
  const lngs = locations.map((location) => location.lng)
  return { north: Math.max(...lats), south: Math.min(...lats), east: Math.max(...lngs), west: Math.min(...lngs) }
}
