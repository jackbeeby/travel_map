import { CATEGORIES } from './categories.js'
import { isValidPosition } from './geo.js'

// The columns a browser is allowed to set.
export const FIELDS = ['name', 'lat', 'lng', 'category', 'notes', 'address', 'source_url', 'google_place_id']

// A place that is not saved yet, with every field filled in.
export function newLocation(values) {
  return { name: '', category: 'other', notes: '', address: '', source_url: '', google_place_id: '', ...values }
}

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
  if (!isValidLink(location.source_url)) {
    return { error: 'Links need to start with http:// or https://' }
  }
  return { location }
}

export function isValidLink(link) {
  return !link.trim() || /^https?:\/\//i.test(link.trim())
}

// While someone is typing, the name can be empty or the link half finished. Leave
// those out, so that they keep their saved value and the rest can be saved already.
export function dropUnfinished(changes) {
  const finished = { ...changes }
  if ('name' in finished && !finished.name.trim()) delete finished.name
  if ('source_url' in finished && !isValidLink(finished.source_url)) delete finished.source_url
  return finished
}

// Number(null) and Number('') are 0, which would put a place off West Africa.
function toNumber(value) {
  return value == null || value === '' ? NaN : Number(value)
}

// These columns are for the server only: after the fields come the map and who added it.
export const INSERT_SQL = `
  INSERT INTO locations (${FIELDS.join(', ')}, map_id, added_by_user, added_by_visitor)
  VALUES (${[...FIELDS, 1, 2, 3].map((_, i) => `$${i + 1}`).join(', ')})
  RETURNING *`

export const UPDATE_SQL = `
  UPDATE locations
  SET ${FIELDS.map((field, i) => `${field} = $${i + 1}`).join(', ')}, updated_at = now()
  WHERE id = $${FIELDS.length + 1}
  RETURNING *`

export function toParams(location) {
  return FIELDS.map((field) => location[field])
}
