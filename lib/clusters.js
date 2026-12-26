// Joins pins that would overlap on the screen into bubbles. Everything here is
// plain maths in pixels, so it can be tested without a map.
import { toLatLng, toPixels } from './camera.js'
import { CATEGORIES } from './categories.js'

export const PIN = 36 // the round part of a pin
export const PIN_RISE = 25 // how far its middle is above the place itself
const CELL = 23 // the space for one icon inside a bubble
export const TOP_KINDS = 3 // a bubble shows this many icons, and the rest as "+5"
// From here on every place gets its own pin, even when two share an address.
export const SEPARATE_ZOOM = 17

// The categories in a bubble with their counts, most common first.
export function countCategories(locations) {
  return CATEGORIES.map(({ id, label }) => ({ id, label, count: locations.filter((l) => l.category === id).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
}

// Wide enough for its icons, and a little bigger the more places there are. An open
// bubble shows every kind of place; a closed one the top few, and how many are left.
export function getBubbleSize(locations, isOpen = false) {
  const kinds = new Set(locations.map((l) => l.category)).size
  const { columns, rows } = getGrid(isOpen ? kinds : Math.min(kinds, TOP_KINDS + 1))
  const padding = 10 + Math.min(5, 0.7 * Math.log2(locations.length))
  const height = rows * CELL + padding
  return { width: Math.max(columns * CELL + padding, kinds === 1 ? height : 0), height }
}

// Where icon number `index` of `count` goes, from the middle of the bubble.
export function getCell(index, count) {
  const { columns, rows } = getGrid(count)
  const row = Math.floor(index / columns)
  const inRow = Math.min(columns, count - row * columns)
  return { x: ((index % columns) - (inRow - 1) / 2) * CELL, y: (row - (rows - 1) / 2) * CELL }
}

function getGrid(count) {
  const columns = Math.ceil(Math.sqrt(count))
  return { columns, rows: Math.ceil(count / columns) }
}

// Returns [{ key, lat, lng, locations }]. One location means an ordinary pin.
// `soloId` always keeps its own pin, so the selected place is never hidden.
export function clusterLocations(locations, zoom, soloId) {
  const items = []
  // In a fixed order, so that adding a place does not reshuffle the others.
  for (const location of [...locations].sort((a, b) => a.id - b.id)) {
    let item = makeItem([location], toPixels(location, zoom))
    if (location.id !== soloId && zoom < SEPARATE_ZOOM) {
      // A bubble that grows may touch the next one, so keep looking.
      let index
      while ((index = items.findIndex((other) => !other.solo && overlaps(item, other))) !== -1) {
        item = join(item, items.splice(index, 1)[0])
      }
    } else item.solo = true
    items.push(item)
  }
  return items.map((item) => ({
    key: item.locations.map((l) => l.id).sort((a, b) => a - b).join('-'),
    locations: item.locations,
    ...(item.locations.length === 1
      ? { lat: item.locations[0].lat, lng: item.locations[0].lng }
      : toLatLng(item, zoom)),
  }))
}

function makeItem(locations, { x, y }) {
  const size = locations.length === 1 ? { width: PIN, height: PIN } : getBubbleSize(locations)
  return { locations, x, y, ...size }
}

function join(a, b) {
  const total = a.locations.length + b.locations.length
  const average = (axis) => (a[axis] * a.locations.length + b[axis] * b.locations.length) / total
  return makeItem([...a.locations, ...b.locations], { x: average('x'), y: average('y') })
}

// Pins may overlap a little before they join.
function overlaps(a, b) {
  const share = 0.8
  return (
    Math.abs(a.x - b.x) < ((a.width + b.width) / 2) * share &&
    Math.abs(a.y - b.y) < ((a.height + b.height) / 2) * share
  )
}
