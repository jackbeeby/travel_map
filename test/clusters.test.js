import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getShape, regroup, step } from '../lib/blobs.js'
import { getCameraFor, planFlight, toPixels } from '../lib/camera.js'
import { clusterLocations, countCategories, getBubbleSize, getCell } from '../lib/clusters.js'

const places = [
  { id: 1, lat: -45.0317, lng: 168.6595, category: 'food' }, // Queenstown
  { id: 2, lat: -45.0284, lng: 168.6561, category: 'viewpoint' }, // Queenstown
  { id: 3, lat: -44.6939, lng: 169.0487, category: 'hike' }, // Wanaka, 50 km away
  { id: 4, lat: 51.1776, lng: -115.5537, category: 'hike' }, // Banff
]
const groups = (items) => items.map((item) => item.key).sort()

test('joins places that are close on the screen, and separates them when zoomed in', () => {
  assert.deepEqual(groups(clusterLocations(places, 3)), ['1-2-3', '4'])
  assert.deepEqual(groups(clusterLocations(places, 10)), ['1-2', '3', '4'])
  assert.deepEqual(groups(clusterLocations(places, 16)), ['1', '2', '3', '4'])
})

test('never loses or repeats a place', () => {
  const many = Array.from({ length: 500 }, (_, i) => ({ id: i, lat: (i * 37) % 80, lng: (i * 91) % 170, category: 'food' }))
  for (const zoom of [0, 2.5, 4, 9]) {
    const ids = clusterLocations(many, zoom).flatMap((item) => item.locations.map((l) => l.id))
    assert.equal(ids.length, 500)
    assert.equal(new Set(ids).size, 500)
  }
})

test('the selected place keeps its own pin', () => {
  assert.deepEqual(groups(clusterLocations(places, 3, 2)), ['1-3', '2', '4'])
})

test('places at the same address separate when fully zoomed in', () => {
  const twins = [places[0], { ...places[0], id: 9 }]
  assert.equal(clusterLocations(twins, 16.5).length, 1)
  assert.equal(clusterLocations(twins, 17).length, 2)
})

test('counts each kind of place, most common first', () => {
  assert.deepEqual(countCategories(places).map((c) => [c.id, c.count]), [['hike', 2], ['food', 1], ['viewpoint', 1]])
})

const kinds = ['food', 'cafe', 'bar', 'hike', 'nature', 'beach', 'viewpoint', 'photography']
const mixed = (count) => kinds.slice(0, count).map((category, id) => ({ id, lat: 10, lng: 10, category }))

test('a closed bubble stays small, however many kinds of places it holds', () => {
  const four = getBubbleSize(mixed(4))
  const eight = getBubbleSize(mixed(8))
  assert.ok(eight.width - four.width < 2) // only for the number of places
  assert.ok(getBubbleSize(mixed(8), true).width > eight.width + 20)
  assert.deepEqual(getBubbleSize(mixed(3), true), getBubbleSize(mixed(3))) // nothing more to show
})

test('icons sit in rows around the middle', () => {
  const cells = Array.from({ length: 8 }, (_, index) => getCell(index, 8))
  assert.equal(new Set(cells.map(({ x, y }) => `${x},${y}`)).size, 8)
  assert.equal(cells.slice(0, 3).reduce((sum, { x }) => sum + x, 0), 0)
  assert.equal(cells[6].x + cells[7].x, 0) // a row that is not full is centred
})

const never = () => false
function settle(blobs) {
  for (let i = 0; i < 300; i++) {
    const result = step(blobs, 1 / 60, never)
    blobs = result.blobs
    if (!result.moving) return blobs
  }
  throw new Error('never came to rest')
}
const near = clusterLocations(places, 16)
const far = clusterLocations(places, 10)

test('pins flow into a bubble and become one, then flow apart again', () => {
  const apart = settle(regroup([], near))
  assert.equal(apart.length, 4)

  const joining = regroup(apart, far)
  const parts = joining.filter((blob) => blob.item.key === '1-2')
  assert.equal(parts.length, 2)
  assert.equal(parts[0].family, parts[1].family) // so that they melt together
  assert.equal(getShape(parts.find((blob) => blob.ids[0] === 1)).category, 'food') // still looks like the pin it was
  assert.equal(joining.find((blob) => blob.item.key === '4').progress, 1) // not disturbed

  const together = settle(joining)
  assert.deepEqual(together.map((blob) => blob.item.key).sort(), ['1-2', '3', '4'])
  assert.equal(settle(regroup(together, near)).length, 4)
})

test('a bubble opens under the mouse, and closes again', () => {
  const [blob] = settle(regroup([], clusterLocations(mixed(8), 5)))
  const closed = getShape(blob).width
  const always = () => true
  for (let i = 0; i < 120; i++) step([blob], 1 / 60, never, always)
  assert.equal(getShape(blob).width, getBubbleSize(mixed(8), true).width)
  // When it falls apart while open, its parts start at the size it had.
  assert.equal(getShape(regroup([blob], clusterLocations(mixed(8), 17))[0]).width, getShape(blob).width)
  settle([blob])
  assert.equal(getShape(blob).width, closed)
})

test('changing direction halfway carries on from the same spot', () => {
  let blobs = regroup(settle(regroup([], near)), far)
  for (let i = 0; i < 8; i++) blobs = step(blobs, 1 / 60, never).blobs
  const before = getShape(blobs.find((blob) => blob.ids.includes(1)))
  const after = getShape(regroup(blobs, near).find((blob) => blob.ids.includes(1)))
  assert.ok(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.width - after.width) < 1e-9)
})

test('new places grow in, and removed ones shrink away', () => {
  const blobs = settle(regroup([], clusterLocations(places.slice(1), 16)))
  assert.equal(regroup(blobs, near).find((blob) => blob.ids.includes(1)).scale, 0)
  const leaving = regroup(blobs, clusterLocations(places.slice(2), 16))
  assert.equal(leaving.filter((blob) => blob.leaving).length, 1)
  assert.equal(settle(leaving).length, 2)
})

test('a flight starts and ends in the right place, and zooms out on the way', () => {
  const from = { center: { lat: -45, lng: 168 }, zoom: 10 }
  const to = { center: { lat: 51, lng: -115 }, zoom: 9 }
  const { at } = planFlight(from, to, 1000)
  for (const [share, end] of [[0, from], [1, to]]) {
    assert.ok(Math.abs(at(share).zoom - end.zoom) < 1e-6)
    assert.ok(Math.abs(at(share).center.lng - end.center.lng) < 1e-6)
  }
  assert.ok(at(0.5).zoom < 5)
  const zoomOnly = planFlight(from, { ...from, zoom: 12 }, 1000)
  assert.ok(Math.abs(zoomOnly.at(1).zoom - 12) < 1e-9)
})

test('finds the camera that shows an area', () => {
  const size = { width: 512, height: 512 }
  const world = getCameraFor({ north: 85.0511, south: -85.0511, west: -180, east: 180 }, size, 0)
  assert.ok(Math.abs(world.zoom - 1) < 0.001)
  assert.ok(Math.abs(world.center.lat) < 0.001 && Math.abs(world.center.lng) < 0.001)
  // New Zealand's area crosses the date line
  const nz = getCameraFor({ north: -29, south: -53, west: 165, east: -175 }, size, 0)
  assert.ok(Math.abs(nz.center.lng - 172.5) < 0.001)
})

test('pixels match the usual web map', () => {
  assert.deepEqual(toPixels({ lat: 0, lng: 0 }, 1), { x: 256, y: 256 })
  assert.ok(Math.abs(toPixels({ lat: 85.0511, lng: -180 }, 0).y) < 0.01)
})
