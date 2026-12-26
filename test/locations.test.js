import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CATEGORIES } from '../lib/categories.js'
import { cleanLocation, dropUnfinished, FIELDS, newLocation } from '../lib/locations.js'
import { SCHEMA } from '../lib/schema.js'

const place = newLocation({ name: 'Blue Lagoon', lat: 63.88, lng: -22.45 })

test('an unfinished name or link is left out, the rest is saved', () => {
  assert.deepEqual(dropUnfinished({ name: ' ', source_url: 'insta', notes: 'New' }), { notes: 'New' })
})

test('a new name, and removing the link, are saved', () => {
  assert.deepEqual(dropUnfinished({ name: 'New', source_url: '' }), { name: 'New', source_url: '' })
})

test('data from the browser is tidied', () => {
  const { location } = cleanLocation({ ...place, name: '  Blue Lagoon ', category: 'nonsense', extra: 1 })
  assert.deepEqual(location, place)
})

test('places without a name, position or proper link are refused', () => {
  for (const wrong of [{ name: ' ' }, { lat: null }, { lng: 181 }, { source_url: 'javascript:alert(1)' }]) {
    assert.ok(cleanLocation({ ...place, ...wrong }).error, JSON.stringify(wrong))
  }
  assert.ok(cleanLocation(null).error)
})

// These two fail when something new is added in one place but not in the others.
test('every field has a column, a blank value and a check', () => {
  for (const field of FIELDS) assert.match(SCHEMA, new RegExp(`\\b${field}\\b`), field)
  assert.deepEqual(Object.keys(place).sort(), [...FIELDS].sort())
  assert.deepEqual(Object.keys(cleanLocation(place).location).sort(), [...FIELDS].sort())
})

test('every category has its own icon', () => {
  const icons = readFileSync(new URL('../components/CategoryIcon.js', import.meta.url), 'utf8')
  for (const { id } of CATEGORIES) assert.match(icons, new RegExp(`^  ${id}: `, 'm'), id)
})
