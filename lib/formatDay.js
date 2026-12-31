// "Fri 12 Mar" for 2027-03-12, or an empty text without a date. The date is already the
// right one for the place, so it must not shift with the time zone of the reader.
export function formatDay(date) {
  if (!date) return ''
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
}
