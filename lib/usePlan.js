import { useEffect, useMemo, useRef, useState } from 'react'
import { callApi, readAnswer } from './callApi.js'
import { getStatuses } from './placeStatus.js'

// Everything a member can do with trips, notes and hearts. The plan itself comes with
// the places from useLocations.
export function usePlanActions(base, setPlan, reload) {
  return useMemo(() => {
    // Also reloads after a problem, so that the screen shows what is really saved.
    const send = async (path, method, body) => {
      try {
        return await callApi(base + path, method, body)
      } finally {
        await reload()
      }
    }
    return {
      saveTrip: ({ id, ...trip }) => (id ? send(`/trips/${id}`, 'PATCH', trip) : send('/trips', 'POST', trip)),
      removeTrip: (id) => send(`/trips/${id}`, 'DELETE'),
      saveItem: (tripId, { id, ...item }) =>
        (id ? send(`/trips/${tripId}/items/${id}`, 'PATCH', item) : send(`/trips/${tripId}/items`, 'POST', item)),
      removeItem: (tripId, id) => send(`/trips/${tripId}/items/${id}`, 'DELETE'),
      moveItem: (tripId, id, day, index) => {
        setPlan((plan) => plan && withMove(plan, tripId, id, day, index)) // at once, without waiting
        return send(`/trips/${tripId}/items/${id}`, 'PATCH', { day, index })
      },
      setFavourite: (locationId, isOn) => {
        setPlan((plan) => {
          if (!plan) return plan
          const others = plan.favourites.filter((heart) => heart.location_id !== locationId || heart.user_id !== plan.me)
          return { ...plan, favourites: isOn ? [...others, { location_id: locationId, user_id: plan.me }] : others }
        })
        return send(`/locations/${locationId}/favourite`, isOn ? 'PUT' : 'DELETE')
      },
      addPhoto: async (tripId, id, file) => {
        await readAnswer(await fetch(`${base}/trips/${tripId}/items/${id}/media`, { method: 'POST', body: file }))
        await reload()
      },
      removePhoto: (tripId, id, photoId) => send(`/trips/${tripId}/items/${id}/media/${photoId}`, 'DELETE'),
    }
  }, [base, setPlan, reload])
}

function withMove(plan, tripId, id, day, index) {
  const trips = plan.trips.map((trip) => {
    if (trip.id !== tripId) return trip
    const item = trip.items.find((other) => other.id === id)
    if (!item) return trip
    const items = trip.items.filter((other) => other.id !== id)
    const sameDay = items.filter((other) => other.day === day)
    const next = sameDay[index ?? sameDay.length]
    items.splice(next ? items.indexOf(next) : items.length, 0, { ...item, day })
    return { ...trip, items }
  })
  return { ...plan, trips }
}

// The places with their `status` (planned, visited or none) and `heart`: mine, theirs (only
// someone else's) or none.
// Looks at the clock every minute, as a place becomes visited by itself.
export function usePlannedPlaces(locations, plan) {
  const [now, setNow] = useState(() => Date.now())
  const before = useRef({ key: '', statuses: new Map() })

  useEffect(() => {
    if (!plan) return
    const timer = setInterval(() => setNow(Date.now()), 60 * 1000)
    return () => clearInterval(timer)
  }, [plan])

  const statuses = useMemo(() => {
    const next = plan ? getStatuses(plan.trips, Math.max(now, Date.now())) : new Map()
    const key = JSON.stringify([...next])
    // The same one as before when nothing changed, or the map would redraw every minute.
    if (key !== before.current.key) before.current = { key, statuses: next }
    return before.current.statuses
  }, [plan, now])

  const places = useMemo(() => {
    if (!plan) return locations
    const likedBy = Map.groupBy(plan.favourites, (heart) => heart.location_id)
    return locations.map((location) => {
      const people = (likedBy.get(location.id) || []).map((heart) => heart.user_id)
      const heart = people.includes(plan.me) ? 'mine' : people.length > 0 ? 'theirs' : ''
      return { ...location, status: statuses.get(location.id), heart, likedBy: people }
    })
  }, [locations, plan, statuses])

  return places
}
