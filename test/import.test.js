import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getFacilMapId, parseImport } from '../lib/importPlaces.js'
import { cleanLocation } from '../lib/locations.js'

const facilmap = readFileSync(new URL('./facilmap-sample.geojson', import.meta.url), 'utf8')

test('imports a FacilMap export', () => {
  const { rows, skipped } = parseImport(facilmap)
  assert.equal(rows.length, 3)
  assert.equal(skipped, 1) // the route
  assert.deepEqual(rows[0], {
    name: 'Ichiran Ramen',
    lat: 34.6686,
    lng: 135.5031,
    category: 'food',
    notes: 'Go before 11am\nhttps://www.instagram.com/p/abc123/\nPrice: cheap',
    address: '',
    source_url: 'https://www.instagram.com/p/abc123/',
    google_place_id: '',
    group: 'Marker · food restaurant',
  })
  assert.equal(rows[1].category, 'hike') // from the type name, as it has no icon
  assert.equal(rows[2].name, 'Untitled place')
  for (const row of rows) assert.ok(cleanLocation(row).location)
})

test('imports a FacilMap CSV, with commas, quotes and new lines in cells', () => {
  const csv = 'Name,Position,Description,Price\n"Noma, ""the"" one","55.68286,12.61037","Line 1\nLine 2",high\n'
  const [row] = parseImport(csv).rows
  assert.equal(row.name, 'Noma, "the" one')
  assert.equal(row.lat, 55.68286)
  assert.equal(row.lng, 12.61037)
  assert.equal(row.notes, 'Line 1\nLine 2\nPrice: high')
})

test('imports the JSON an AI produces and leaves unknown positions empty', () => {
  const { rows } = parseImport('[{"name":"Trolltunga","category":"hike","address":"Norway","source_url":"https://tiktok.com/x"},{"name":"A","lat":0,"lng":10.5}]')
  assert.equal(rows[0].category, 'hike')
  assert.equal(rows[0].lat, null)
  assert.equal(rows[0].source_url, 'https://tiktok.com/x')
  assert.deepEqual([rows[1].lat, rows[1].lng], [0, 10.5])
})

test('imports a plain list', () => {
  const { rows } = parseImport('- Blue Lagoon, Iceland | activity | book ahead\n\n48.8584, 2.2945\nCafé Central Vienna')
  assert.deepEqual(rows.map((r) => [r.name, r.category, r.notes, r.lat]), [
    ['Blue Lagoon, Iceland', 'activity', 'book ahead', null],
    ['48.8584, 2.2945', 'other', '', 48.8584],
    ['Café Central Vienna', 'cafe', '', null],
  ])
})

test('explains input it cannot read', () => {
  assert.throws(() => parseImport('  '), /nothing/)
  assert.throws(() => parseImport('{oops'), /not valid/)
  assert.throws(() => parseImport('{"features":[]}'), /No places/)
})

test('finds the map id in a FacilMap link, and only there', () => {
  assert.equal(getFacilMapId('https://facilmap.org/my-map#5/12.3/4.5/Mpnk'), 'my-map')
  assert.equal(getFacilMapId('facilmap.org/My%20Map?x=1'), 'My Map')
  assert.equal(getFacilMapId('my-map'), 'my-map')
  assert.equal(getFacilMapId('https://evil.example/facilmap.org/x'), null)
  assert.equal(getFacilMapId(null), null)
})

test('rejects bad locations', () => {
  assert.ok(cleanLocation({ name: 'x', lat: null, lng: 5 }).error)
  assert.ok(cleanLocation({ name: 'x', lat: 91, lng: 5 }).error)
  assert.ok(cleanLocation({ name: ' ', lat: 1, lng: 5 }).error)
  assert.ok(cleanLocation({ name: 'x', lat: 1, lng: 5, source_url: 'javascript:alert(1)' }).error)
  assert.ok(cleanLocation(null).error)
})
