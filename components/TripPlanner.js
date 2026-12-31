import { useCallback, useMemo } from 'react'
import { ArrowLeft, CalendarDays, Map as MapIcon, Plus, Settings, X } from 'lucide-react'
import { formatDay } from '../lib/formatDay.js'
import { getDate } from '../lib/tripRules.js'
import NoteForm from './NoteForm.js'
import TripDay from './TripDay.js'
import TripForm from './TripForm.js'

// The window with the trips. `view` says what it shows, and `onView` changes part of that:
//   tripId   the open trip, or null for the list of trips
//   editing  its settings are open, or a new trip is being made
//   note     the note that is open, without an id when it is new
//   adding   { day } of the + that was pressed, or null
export default function TripPlanner({ plan, locations, view, drag, leaving, actions, onView, onStartDrag, onAddPlace, onRemoveItem, onOpenPlace, onOpenPhoto, onShowOnMap, onClose }) {
  const places = useMemo(() => new Map(locations.map((location) => [location.id, location])), [locations])
  const trip = plan.trips.find((other) => other.id === view.tripId)
  // Fresh from the plan, as its photos can still be on their way.
  const note = view.note && (trip?.items.find((item) => item.id === view.note.id) || view.note)
  const closeAdd = useCallback(() => onView({ adding: null }), [onView])
  const isTimeline = trip && !view.editing && !note

  const title = view.editing ? (trip ? 'Trip settings' : 'New trip') : trip && note ? (note.id ? 'Note' : 'New note') : trip ? trip.name : 'Trips'
  const goBack = view.editing || note ? () => onView({ editing: false, note: null }) : () => onView({ tripId: null, adding: null })

  return (
    <aside className={leaving ? 'planner leaving' : 'planner'} aria-label="Trip planner" inert={leaving}>
      <div className="planner-header">
        {(trip || view.editing) && <button className="icon-button" aria-label="Back" onClick={goBack}><ArrowLeft size={20} /></button>}
        <div>
          <h2>{title}</h2>
          {isTimeline && <p className="muted">{describeDates(trip)}</p>}
        </div>
        {isTimeline && (
          <>
            <button className="icon-button" aria-label="Show the trip on the map" title="Show the trip on the map" onClick={() => onShowOnMap(trip.id, 'all')}><MapIcon size={19} /></button>
            <button className="icon-button" aria-label="Trip settings" title="Trip settings" onClick={() => onView({ editing: true, adding: null })}><Settings size={19} /></button>
          </>
        )}
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>

      <div className={isTimeline ? 'planner-scroll timeline' : 'planner-scroll'} data-drag-scroll>
        {view.editing && (
          <TripForm
            key={trip?.id || 'new'}
            trip={trip}
            onSave={async (changes) => {
              const saved = await actions.saveTrip(changes)
              onView({ editing: false, tripId: saved.id })
            }}
            onDelete={async () => {
              await actions.removeTrip(trip.id)
              onView({ editing: false, tripId: null })
            }}
            onClose={() => onView({ editing: false })}
          />
        )}

        {!view.editing && !trip && (
          <>
            {plan.trips.length === 0 && <p className="planner-intro muted">Plan a trip day by day, with places from your map and notes.</p>}
            <ul className="trip-list">
              {plan.trips.map((other) => (
                <li key={other.id}>
                  <button onClick={() => onView({ tripId: other.id })}>
                    <span className="trip-icon"><CalendarDays size={20} aria-hidden="true" /></span>
                    <span className="trip-text">
                      <strong>{other.name}</strong>
                      <span className="muted">{describeDates(other)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button className="button primary" onClick={() => onView({ editing: true })}><Plus size={18} aria-hidden="true" /> New trip</button>
          </>
        )}

        {trip && !view.editing && note && (
          <NoteForm
            note={note}
            onSave={(changes) => actions.saveItem(trip.id, changes)}
            onAddPhoto={(id, file) => actions.addPhoto(trip.id, id, file)}
            onRemovePhoto={(photoId) => actions.removePhoto(trip.id, note.id, photoId)}
            onDelete={async () => {
              await actions.removeItem(trip.id, note.id)
              onView({ note: null })
            }}
            onOpenPhoto={(photoId) => onOpenPhoto(trip.id, note.id, photoId)}
            onClose={() => onView({ note: null })}
          />
        )}

        {isTimeline && (
          <>
            {trip.items.length === 0 && !view.adding && <p className="planner-intro muted">Press + on a day to add a place or a note.</p>}
            {[...Array.from({ length: trip.days }, (_, i) => i), null].map((day) => (
              <TripDay
                key={day ?? 'ideas'}
                trip={trip}
                day={day}
                places={places}
                drag={drag}
                isAdding={view.adding?.day === day}
                onStartDrag={onStartDrag}
                onOpenItem={(item) => (item.kind === 'note' ? onView({ note: item }) : onOpenPlace(places.get(item.location_id)))}
                onOpenPhoto={(item, photoId) => onOpenPhoto(trip.id, item.id, photoId)}
                onRemoveItem={(item) => onRemoveItem(trip.id, item.id)}
                onMove={(id, onDay, index) => actions.moveItem(trip.id, id, onDay, index)}
                onAdd={(onDay) => onView({ adding: { day: onDay } })}
                onCloseAdd={closeAdd}
                onPick={(place) => onAddPlace(trip.id, place, day)}
                onNote={(text) => onView({ adding: null, note: { title: text, day } })}
                onShowOnMap={(shown) => onShowOnMap(trip.id, shown)}
              />
            ))}
          </>
        )}
      </div>
    </aside>
  )
}

function describeDates(trip) {
  if (!trip.start_date) return `${trip.days} ${trip.days === 1 ? 'day' : 'days'}, no dates yet`
  const end = getDate(trip, trip.days - 1)
  return `${formatDay(trip.start_date)} – ${formatDay(end)} ${end.slice(0, 4)}`
}
