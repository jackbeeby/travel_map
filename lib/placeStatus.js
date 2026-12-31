import { isPast } from './tripRules.js'

// Planned or visited. Nobody has to keep this up to date: it follows from the trips and
// the clock, each time either changes. Returns a Map from the id of a place to 'planned' or
// 'visited'; the others are not on a trip. `trips` is what /api/maps/…/plan answers.
export function getStatuses(trips, now) {
  const statuses = new Map()
  for (const trip of trips) {
    const isOver = isPast(trip, trip.days - 1, now)
    for (const { location_id: id, day } of trip.items) {
      if (!id || (day === null && isOver)) continue // an idea that did not make it
      // Going back is more interesting than having been there.
      if (day === null || !isPast(trip, day, now)) statuses.set(id, 'planned')
      else if (!statuses.has(id)) statuses.set(id, 'visited')
    }
  }
  return statuses
}
