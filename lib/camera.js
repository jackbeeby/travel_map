// Where the map looks, and smooth flights from one view to another.

// Where a place is on a flat picture of the world, in pixels at this zoom.
export function toPixels({ lat, lng }, zoom) {
  const size = 256 * 2 ** zoom
  const sin = Math.sin((lat * Math.PI) / 180)
  return { x: (lng / 360 + 0.5) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size }
}

export function toLatLng({ x, y }, zoom) {
  const size = 256 * 2 ** zoom
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI
  return { lat, lng: (x / size - 0.5) * 360 }
}

// The { center, zoom } that shows all of `bounds` in a map of this size.
export function getCameraFor({ north, south, east, west }, { width, height }, padding) {
  // Across the date line (New Zealand, for example) use the wider side, as the
  // map ends there.
  if (west > east) {
    if (180 - west > east + 180) east = 180
    else west = -180
  }
  const topLeft = toPixels({ lat: north, lng: west }, 0)
  const bottomRight = toPixels({ lat: south, lng: east }, 0)
  const zoomX = Math.log2(Math.max(width - 2 * padding, 50) / (bottomRight.x - topLeft.x))
  const zoomY = Math.log2(Math.max(height - 2 * padding, 50) / (bottomRight.y - topLeft.y))
  return {
    center: toLatLng({ x: (topLeft.x + bottomRight.x) / 2, y: (topLeft.y + bottomRight.y) / 2 }, 0),
    zoom: Math.min(zoomX, zoomY, 20),
  }
}

// The path between two views: far trips zoom out, travel, and zoom in again.
// From "Smooth and efficient zooming and panning" by Van Wijk and Nuij (2003).
// Returns { length, at(share) } where share goes from 0 to 1.
export function planFlight(from, to, size) {
  const curve = 1.3
  const a = toPixels(from.center, 0)
  const b = toPixels(to.center, 0)
  const startWidth = size / 2 ** from.zoom
  const endWidth = size / 2 ** to.zoom
  const distance = Math.hypot(b.x - a.x, b.y - a.y)
  const view = (share, width) => ({
    center: toLatLng({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }, 0),
    zoom: Math.log2(size / width),
  })

  if (distance < startWidth * 1e-4) {
    const length = Math.abs(Math.log(endWidth / startWidth)) / curve
    // Zooms around the point in the middle, so the end is exactly `to`.
    return { length, at: (share) => view(share, startWidth * (endWidth / startWidth) ** share) }
  }
  const slope = (width, sign) => {
    const other = sign > 0 ? startWidth : endWidth
    const value = (endWidth ** 2 - startWidth ** 2 + sign * curve ** 4 * distance ** 2) / (2 * other * curve ** 2 * distance)
    return Math.log(Math.sqrt(value ** 2 + 1) - value)
  }
  const start = slope(startWidth, 1)
  const length = (slope(endWidth, -1) - start) / curve
  return {
    length,
    at: (share) => {
      if (share >= 1) return view(1, endWidth)
      const s = curve * share * length + start
      const travelled = (startWidth / (curve ** 2 * distance)) * (Math.cosh(start) * Math.tanh(s) - Math.sinh(start))
      return view(travelled, (startWidth * Math.cosh(start)) / Math.cosh(s))
    },
  }
}

const flights = new WeakMap() // map -> { stop, to } while it is flying

export function stopFlight(map) {
  flights.get(map)?.stop()
}

// Where the map is, or will be when its flight ends.
export function getDestination(map) {
  return flights.get(map)?.to || { center: map.getCenter().toJSON(), zoom: map.getZoom() }
}

// Glides the map to a view. Touching the map takes over straight away.
export function flyTo(map, target, { onEnd } = {}) {
  stopFlight(map)
  const div = map.getDiv()
  const lowest = map.get('minZoom') || 0
  const to = { center: target.center, zoom: Math.max(target.zoom, lowest) }
  const from = { center: map.getCenter().toJSON(), zoom: map.getZoom() }
  const { length, at } = planFlight(from, to, Math.max(div.offsetWidth, 1))
  const time = Math.min(Math.max(length * 420, 320), 1300)

  if (matchMedia('(prefers-reduced-motion: reduce)').matches || length < 0.001) {
    map.moveCamera(to)
    onEnd?.()
    return
  }

  let frame
  let began
  const stop = () => {
    cancelAnimationFrame(frame)
    div.removeEventListener('pointerdown', stop, true)
    div.removeEventListener('wheel', stop, true)
    flights.delete(map)
    onEnd?.()
  }
  const step = (now) => {
    began ??= now
    const share = Math.min((now - began) / time, 1)
    const { center, zoom } = at(easeInOut(share))
    map.moveCamera({ center, zoom: Math.max(zoom, lowest) })
    if (share < 1) frame = requestAnimationFrame(step)
    else stop()
  }
  div.addEventListener('pointerdown', stop, true)
  div.addEventListener('wheel', stop, { capture: true, passive: true })
  flights.set(map, { stop, to })
  frame = requestAnimationFrame(step)
}

// Leaves quickly and lands softly.
function easeInOut(x) {
  const turn = 0.35
  const height = (3 * turn) / (2 + turn) // makes both halves meet at the same speed
  return x < turn ? height * (x / turn) ** 2 : 1 - (1 - height) * ((1 - x) / (1 - turn)) ** 3
}
