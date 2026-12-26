import { CATEGORIES } from './categories.js'
import { isValidPosition } from './geo.js'

// The columns a browser is allowed to set.
export const FIELDS = ['name', 'lat', 'lng', 'category', 'notes', 'address', 'source_url', 'google_place_id']

// Checks and tidies data from the browser. Returns { location } or { error }.
export function cleanLocation(input) {
  const text = (value, max) => (value == null ? '' : String(value).trim().slice(0, max))
  const location = {
    name: text(input?.name, 200),
    lat: toNumber(input?.lat),
    lng: toNumber(input?.lng),
    category: CATEGORIES.some((c) => c.id === input?.category) ? input.category : 'other',
    notes: text(input?.notes, 20000),
    address: text(input?.address, 500),
    source_url: text(input?.source_url, 2000),
    google_place_id: text(input?.google_place_id, 500),
  }
  if (!location.name) return { error: 'Give the place a name.' }
  if (!isValidPosition(location.lat, location.lng)) return { error: `"${location.name}" has no valid position.` }
  if (location.source_url && !/^https?:\/\//i.test(location.source_url)) {
    return { error: 'Links need to start with http:// or https://' }
  }
  return { location }
}

// Number(null) and Number('') are 0, which would put a place off West Africa.
function toNumber(value) {
  return value == null || value === '' ? NaN : Number(value)
}

export const INSERT_SQL = `
  INSERT INTO locations (${FIELDS.join(', ')})
  VALUES (${FIELDS.map((_, i) => `$${i + 1}`).join(', ')})
  RETURNING *`

export const UPDATE_SQL = `
  UPDATE locations
  SET ${FIELDS.map((field, i) => `${field} = $${i + 1}`).join(', ')}, updated_at = now()
  WHERE id = $${FIELDS.length + 1}
  RETURNING *`

export function toParams(location) {
  return FIELDS.map((field) => location[field])
}
