export function isValidPosition(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
}

// `bounds` is { north, south, east, west }, as Google Maps provides it.
export function isInBounds(bounds, { lat, lng }) {
  if (lat > bounds.north || lat < bounds.south) return false
  // When the map crosses the date line (Fiji, for example) west is above east.
  if (bounds.west > bounds.east) return lng >= bounds.west || lng <= bounds.east
  return lng >= bounds.west && lng <= bounds.east
}

export function distanceInMetres(a, b) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180
  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

// Is this place already saved? Same Google place, or same name within 100 m.
export function findDuplicate(place, locations) {
  const name = place.name.trim().toLowerCase()
  return locations.find(
    (saved) =>
      (place.google_place_id && place.google_place_id === saved.google_place_id) ||
      (saved.name.trim().toLowerCase() === name && distanceInMetres(place, saved) < 100),
  )
}

// Understands "35.01, 135.76", "35.01N 135.76E", 35°0'36"N 135°45'36"E and full
// Google Maps links. Returns { lat, lng } or null.
export function parseCoordinates(input) {
  const text = String(input || '').trim()

  if (/^https?:\/\//i.test(text)) {
    // !3d..!4d.. is the place itself; @lat,lng is only where the map was centred.
    const match =
      text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
      text.match(/[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i) ||
      text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
    return match ? toPosition(Number(match[1]), Number(match[2])) : null
  }

  const decimal = text.match(
    /^\(?\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([NS])?(\s*[,;]\s*|\s+)(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*\)?$/i,
  )
  if (decimal) {
    const [, lat, ns, separator, lng, ew] = decimal
    // "10 20" could be part of an address, so without a comma expect decimals.
    const looksRight = /[,;]/.test(separator) || (lat.includes('.') && lng.includes('.')) || (ns && ew)
    if (looksRight) return toPosition(withSign(Number(lat), ns), withSign(Number(lng), ew))
  }

  const part = String.raw`(\d{1,3})\s*°\s*(?:(\d{1,2}(?:\.\d+)?)\s*['′’]\s*)?(?:(\d{1,2}(?:\.\d+)?)\s*(?:"|″|”|'')\s*)?`
  const degrees = text.match(new RegExp(`^${part}([NS])[\\s,]*${part}([EW])$`, 'i'))
  if (degrees) {
    const toDecimal = (d, m = 0, s = 0) => Number(d) + Number(m) / 60 + Number(s) / 3600
    return toPosition(
      withSign(toDecimal(degrees[1], degrees[2], degrees[3]), degrees[4]),
      withSign(toDecimal(degrees[5], degrees[6], degrees[7]), degrees[8]),
    )
  }
  return null
}

function withSign(value, direction) {
  return /[SW]/i.test(direction || '') ? -Math.abs(value) : value
}

function toPosition(lat, lng) {
  return isValidPosition(lat, lng) ? { lat, lng } : null
}
