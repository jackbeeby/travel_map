import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isShown, NO_FILTERS } from '../lib/filters.js'
import { getStatuses } from '../lib/placeStatus.js'
import { isDate, toMoment } from '../lib/timeZones.js'
import { cleanItem, cleanTrip, getDayName, getPlaceIds, isPast } from '../lib/tripRules.js'

const SYDNEY = 'Australia/Sydney'
const TOKYO = 'Asia/Tokyo'
const makeItem = (location_id, day) => ({ location_id, day })
const makeTrip = (items = [], values = {}) => ({ start_date: '2027-03-10', days: 5, day_one: 0, time_zone: TOKYO, home_zone: SYDNEY, items, ...values })

test('a local time is the right moment, also when the clocks change', () => {
  assert.equal(new Date(toMoment('2027-01-10', '09:00', TOKYO)).toISOString(), '2027-01-10T00:00:00.000Z')
  assert.equal(new Date(toMoment('2027-01-10', '09:00', SYDNEY)).toISOString(), '2027-01-09T22:00:00.000Z')
  assert.equal(new Date(toMoment('2027-07-10', '09:00', SYDNEY)).toISOString(), '2027-07-09T23:00:00.000Z')
  // New York goes to summer time on 14 March 2027, at 02:00.
  assert.equal(new Date(toMoment('2027-03-14', '01:30', 'America/New_York')).toISOString(), '2027-03-14T06:30:00.000Z')
  assert.equal(new Date(toMoment('2027-03-14', '04:00', 'America/New_York')).toISOString(), '2027-03-14T08:00:00.000Z')
})

test('trips are checked', () => {
  const input = { name: ' Japan ', days: 5, time_zone: TOKYO, home_zone: SYDNEY }
  assert.deepEqual(cleanTrip(input).trip, { name: 'Japan', start_date: null, days: 5, day_one: 0, time_zone: TOKYO, home_zone: SYDNEY })
  assert.equal(cleanTrip({ ...input, start_date: '2028-02-27', end_date: '2028-03-01' }).trip.days, 4) // a leap year
  assert.equal(cleanTrip({ ...input, day_one: 99 }).trip.day_one, 4)
  for (const wrong of [{ name: '' }, { days: 0 }, { days: 366 }, { days: 1.5 }, { start_date: '2027-02-30' }, { end_date: '2027-03-01' },
    { start_date: '2027-03-02', end_date: '2027-03-01' }, { time_zone: 'Moon/Base' }, { home_zone: '' }]) {
    assert.ok(cleanTrip({ ...input, ...wrong }).error, JSON.stringify(wrong))
  }
  assert.ok(!isDate('2027-13-01'))
})

test('days before the count starts are for travelling', () => {
  assert.deepEqual([0, 1, 2].map((day) => getDayName(makeTrip([], { day_one: 1 }), day)), ['Travel day', 'Day 1', 'Day 2'])
  assert.deepEqual([0, 1, 2].map((day) => getDayName(makeTrip([], { day_one: 2 }), day)), ['Travel day 1', 'Travel day 2', 'Day 1'])
})

test('things on a trip are checked', () => {
  const clean = (values) => cleanItem({ kind: 'note', title: 'Flight', day: 1, ...values }, 5)
  assert.deepEqual(clean({ title: ' Flight ', link: 'airline.com/booking' }).item,
    { location_id: null, kind: 'note', title: 'Flight', day: 1, notes: '', link: 'https://airline.com/booking' })
  assert.equal(clean({ link: 'http://a.com/x?y=1' }).item.link, 'http://a.com/x?y=1')
  assert.equal(clean({ kind: 'place', location_id: 4, day: null }).item.location_id, 4)
  assert.equal(clean({ location_id: 4 }).item.location_id, null)
  for (const wrong of [{ title: ' ' }, { day: 5 }, { day: -1 }, { kind: 'flight' }, { link: 'not a link' }, { link: 'javascript:alert(1)' }, { link: 'word' }]) {
    assert.ok(clean(wrong).error, JSON.stringify(wrong))
  }
})

test('a day is over at midnight there, not here', () => {
  assert.ok(!isPast(makeTrip(), 0, Date.parse('2027-03-10T14:59:00Z')))
  assert.ok(isPast(makeTrip(), 0, Date.parse('2027-03-10T15:00:00Z')))
  assert.ok(!isPast(makeTrip([], { start_date: null }), 0, Date.parse('2099-01-01T00:00:00Z')))
})

test('a place is planned, and visited once its day has passed', () => {
  const trip = makeTrip([makeItem(1, 0), makeItem(2, 3), makeItem(3, null), makeItem(4, 0), makeItem(4, 4), makeItem(null, 0)])
  const read = (now) => [1, 2, 3, 4, 5].map((id) => getStatuses([trip], Date.parse(now)).get(id))
  assert.deepEqual(read('2027-03-12T00:00:00Z'), ['visited', 'planned', 'planned', 'planned', undefined])
  assert.deepEqual(read('2027-04-01T00:00:00Z'), ['visited', 'visited', undefined, 'visited', undefined])
})

test('finds the places of a trip, a day or the ideas', () => {
  const trip = makeTrip([makeItem(1, 0), makeItem(2, 3), makeItem(3, null), makeItem(null, 0)])
  assert.deepEqual(['all', 0, null, 1].map((day) => [...getPlaceIds(trip, day)]), [[1, 2, 3], [1], [3], []])
})

test('filters work together, and one match in a group is enough', () => {
  const place = { category: 'food', likedBy: [2], added_by: { key: 'user-7' } }
  const check = (filters, categories = []) => isShown(place, categories, { ...NO_FILTERS, ...filters })
  assert.ok(check({}))
  assert.ok(check({ favourites: [1, 2], addedBy: [7, 8] }, ['food', 'bar']))
  assert.ok(check({ favourites: ['anyone'] }))
  assert.ok(check({ fade: ['planned'] })) // pale, but there
  assert.ok(!check({}, ['bar']))
  assert.ok(!check({ favourites: [1] }))
  assert.ok(!check({ addedBy: [2] }))
  assert.ok(!isShown({ category: 'food', added_by: null }, [], { ...NO_FILTERS, addedBy: [7] })) // from before accounts
})
