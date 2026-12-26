import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findDuplicate, isInBounds, parseCoordinates } from '../lib/geo.js'

test('reads the usual ways of writing coordinates', () => {
  assert.deepEqual(parseCoordinates('35.0116, 135.7681'), { lat: 35.0116, lng: 135.7681 })
  assert.deepEqual(parseCoordinates('(-33.8568 151.2153)'), { lat: -33.8568, lng: 151.2153 })
  assert.deepEqual(parseCoordinates('33.8568 S, 151.2153 E'), { lat: -33.8568, lng: 151.2153 })
  assert.deepEqual(parseCoordinates('13°09\'47"S 72°32\'42"W'), { lat: -(13 + 9 / 60 + 47 / 3600), lng: -(72 + 32 / 60 + 42 / 3600) })
})

test('reads Google Maps links and prefers the place over the map centre', () => {
  const link = 'https://www.google.com/maps/place/X/@48.1,2.1,17z/data=!3m1!8m2!3d48.8584!4d2.2945'
  assert.deepEqual(parseCoordinates(link), { lat: 48.8584, lng: 2.2945 })
  assert.deepEqual(parseCoordinates('https://maps.google.com/?q=1.5,2.5'), { lat: 1.5, lng: 2.5 })
  assert.equal(parseCoordinates('https://www.instagram.com/p/abc'), null)
})

test('does not mistake addresses for coordinates', () => {
  for (const text of ['10 Downing Street', '10 20', '95.1, 20.2', 'Kyoto', '']) assert.equal(parseCoordinates(text), null)
})

test('bounds work across the date line', () => {
  const fiji = { north: -10, south: -25, west: 170, east: -170 }
  assert.ok(isInBounds(fiji, { lat: -17, lng: 178 }))
  assert.ok(isInBounds(fiji, { lat: -17, lng: -178 }))
  assert.ok(!isInBounds(fiji, { lat: -17, lng: 0 }))
})

test('finds duplicates by name and distance', () => {
  const saved = [{ name: 'Fushimi Inari', lat: 34.9671, lng: 135.7727, google_place_id: '' }]
  assert.ok(findDuplicate({ name: 'fushimi inari ', lat: 34.96712, lng: 135.77271 }, saved))
  assert.ok(!findDuplicate({ name: 'Fushimi Inari', lat: 35.5, lng: 135.7727 }, saved))
})
