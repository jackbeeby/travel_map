import { addDays, countDays, isDate, isZone, toMoment } from './timeZones.js'

// What a trip is made of, and what follows from it. Used by the browser and the server.
export const MAX_DAYS = 365

const text = (value, max) => (value == null ? '' : String(value).trim().slice(0, max))

// Checks and tidies a trip from the browser. Returns { trip } or { error }.
// `end_date` may be given instead of `days`.
export function cleanTrip(input) {
  const start = input?.start_date || null
  const end = input?.end_date || null
  if (start && !isDate(start)) return { error: 'That start date does not exist.' }
  if (end && (!isDate(end) || !start)) return { error: 'Choose a start date and an end date.' }
  const days = end ? countDays(start, end) + 1 : Number(input?.days)
  if (end && days < 1) return { error: 'The trip ends before it starts.' }
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) return { error: `A trip can have 1 to ${MAX_DAYS} days.` }
  const trip = {
    name: text(input?.name, 100),
    start_date: start,
    days,
    day_one: Math.min(toDay(input?.day_one) ?? 0, days - 1),
    time_zone: input?.time_zone,
    home_zone: input?.home_zone,
  }
  if (!trip.name) return { error: 'Give the trip a name.' }
  if (!isZone(trip.time_zone) || !isZone(trip.home_zone)) return { error: 'Choose a time zone from the list.' }
  return { trip }
}

// The same for something on a trip of `days` days: a place on the map, or a note.
// Returns { item } or { error }.
export function cleanItem(input, days) {
  if (!['place', 'note'].includes(input?.kind)) return { error: 'Choose a place, or make a note.' }
  const day = input.day == null ? null : toDay(input.day)
  if (input.day != null && (day === null || day >= days)) return { error: 'That day is not part of the trip.' }
  const link = cleanLink(input.link)
  if (link === null) return { error: 'That link does not look right.' }
  const item = {
    location_id: input.kind === 'place' && Number.isInteger(input.location_id) ? input.location_id : null,
    kind: input.kind,
    title: text(input.title, 200),
    day,
    notes: text(input.notes, 20000),
    link,
  }
  if (!item.title) return { error: 'Give it a title.' }
  return { item }
}

// People type "booking.com/123". Returns null when it cannot be a web address.
function cleanLink(value) {
  const link = text(value, 2000)
  if (!link) return ''
  const full = /^https?:\/\//i.test(link) ? link : `https://${link}`
  return URL.canParse(full) && !/\s/.test(full) && new URL(full).hostname.includes('.') ? full : null
}

function toDay(value) {
  return Number.isInteger(value) && value >= 0 ? value : null
}

export const getDate = (trip, day) => (trip.start_date ? addDays(trip.start_date, day) : '')

// "Day 3", or "Travel day" for those before the count starts.
export function getDayName(trip, day) {
  if (day >= trip.day_one) return `Day ${day - trip.day_one + 1}`
  return trip.day_one === 1 ? 'Travel day' : `Travel day ${day + 1}`
}

// Whether a day is over, there. Never without dates.
export function isPast(trip, day, now) {
  return Boolean(trip.start_date) && now >= toMoment(getDate(trip, day + 1), '00:00', trip.time_zone)
}

// The places on a whole trip ('all'), on one day, or among the ideas (null).
export function getPlaceIds(trip, day) {
  const items = trip.items.filter((item) => item.location_id && (day === 'all' || item.day === day))
  return new Set(items.map((item) => item.location_id))
}
