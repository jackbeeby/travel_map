import { useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Plus } from 'lucide-react'
import { formatDay } from '../lib/formatDay.js'
import { getDate, getDayName } from '../lib/tripRules.js'

// Chooses the days of a trip that a place is on. Pressing a day again takes it off.
export default function TripPicker({ place, trips, onAdd, onRemove, onNewTrip }) {
  const [chosenId, setChosenId] = useState(trips.length === 1 ? trips[0].id : null)
  const trip = trips.find((other) => other.id === chosenId)
  const findItem = (on, day) => on.items.find((item) => item.location_id === place.id && item.day === day)

  if (!trip) {
    return (
      <ul className="trip-picker" aria-label="Choose a trip">
        {trips.map((other) => (
          <li key={other.id}>
            <button onClick={() => setChosenId(other.id)}>
              <span>{other.name}</span> <ChevronRight size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
        <li><button onClick={onNewTrip}><Plus size={18} aria-hidden="true" /> <span>New trip</span></button></li>
      </ul>
    )
  }
  return (
    <ul className="trip-picker" aria-label={`Choose a day of ${trip.name}`}>
      <li className="trip-picker-title">
        {trips.length > 1 && <button className="icon-button" aria-label="Other trips" onClick={() => setChosenId(null)}><ArrowLeft size={18} /></button>}
        <strong>{trip.name}</strong>
      </li>
      {[...Array.from({ length: trip.days }, (_, i) => i), null].map((day) => {
        const item = findItem(trip, day)
        return (
          <li key={day ?? 'ideas'}>
            <button aria-pressed={Boolean(item)} onClick={() => (item ? onRemove(trip.id, item.id) : onAdd(trip.id, day))}>
              <span>{day === null ? 'Not sure which day yet' : getDayName(trip, day)}</span>
              {day !== null && trip.start_date && <small>{formatDay(getDate(trip, day))}</small>}
              {item && <Check size={18} aria-label="On this day" />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
