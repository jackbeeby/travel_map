// Dates, times and time zones of trips. A date is text such as 2027-03-28, a time such as
// 09:30, and a zone such as Asia/Tokyo. The browser and Node know all zones, including
// when summer time starts, so no package is needed.
const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

const formats = new Map() // making one is slow, so each is kept

function getFormat(zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }))
  }
  return formats.get(zone)
}

export function isZone(zone) {
  if (typeof zone !== 'string' || !zone) return false
  try {
    getFormat(zone)
    return true
  } catch {
    return false
  }
}

export function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const time = Date.parse(`${text}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text)
}

export const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
export const countDays = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY)

// How many minutes a zone is ahead of UTC at a moment.
export function getOffset(zone, at) {
  const parts = Object.fromEntries(getFormat(zone).formatToParts(at).map(({ type, value }) => [type, Number(value)]))
  const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return Math.round((local - Math.floor(at / 1000) * 1000) / MINUTE)
}

// The moment at which a clock in that zone shows this date and time.
export function toMoment(date, time, zone) {
  const asUtc = Date.parse(`${date}T${time}:00Z`)
  const guess = asUtc - getOffset(zone, asUtc) * MINUTE
  return asUtc - getOffset(zone, guess) * MINUTE // again, for the day the clocks change
}
