import { useState } from 'react'
import { CalendarPlus, Check, Clapperboard, ExternalLink, Heart, Navigation, Pencil, Trash2, X } from 'lucide-react'
import { getCategory } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'
import ConfirmButton from './ConfirmButton.js'
import HeartButton from './HeartButton.js'
import Initials from './Initials.js'
import MediaStrip from './MediaStrip.js'
import TripPicker from './TripPicker.js'

// `reel` is the one whose places are being added, if any. `planning` is for members: the
// plan, and what can be done with it.
export default function LocationDetails({ location, canEdit, planning, reel, onAddReel, onOpenMedia, onUpload, onEdit, onDelete, onClose }) {
  const [error, setError] = useState('')
  const [pickingTrip, setPickingTrip] = useState(false)
  const fans = planning ? planning.plan.people.filter((person) => location.likedBy.includes(person.id)) : []
  const { label, color } = getCategory(location.category)

  const hasReel = reel && location.media.some((item) => item.id === reel.id)

  async function attempt(work) {
    setError('')
    try {
      await work()
    } catch (problem) {
      setError(problem.message)
    }
  }

  return (
    <section className="panel" aria-label={location.name} style={{ '--color': color }}>
      <div className="panel-header">
        <span className="category-label"><CategoryIcon category={location.category} /> {label}</span>
        <Initials person={location.added_by} />
        {planning && <HeartButton place={location} onChange={(isOn) => attempt(() => planning.onFavourite(isOn))} />}
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>

      <div className="panel-body">
        <h2>{location.name}</h2>
        {reel && (
          <button className="button" disabled={hasReel} onClick={() => attempt(onAddReel)}>
            {hasReel ? <Check size={16} aria-hidden="true" /> : <Clapperboard size={16} aria-hidden="true" />}
            {hasReel ? 'Has this reel' : 'Add the reel here'}
          </button>
        )}
        {fans.length > 0 && (
          <p className="fans" title={`Favourite of ${fans.map((person) => person.name).join(' and ')}`}>
            <Heart size={16} aria-label="Favourite of" />
            {fans.map((person) => <Initials key={person.id} person={{ ...person, key: `user-${person.id}` }} title={person.name} />)}
          </p>
        )}
        <MediaStrip media={location.media} onOpen={onOpenMedia} onUpload={onUpload} />
        {location.address && <p className="muted">{location.address}</p>}
        {location.notes
          ? <p className="notes">{location.notes}</p>
          : canEdit && <button className="link-button" onClick={onEdit}>Add notes</button>}
        <div className="links">
          {location.source_url && (
            <a href={location.source_url} target="_blank" rel="noreferrer">
              <ExternalLink size={16} aria-hidden="true" /> {getSiteName(location.source_url)}
            </a>
          )}
          <a href={getGoogleMapsUrl(location)} target="_blank" rel="noreferrer">
            <Navigation size={16} aria-hidden="true" /> Open in Google Maps
          </a>
        </div>
      </div>

      {pickingTrip && planning && (
        <TripPicker
          place={location}
          trips={planning.plan.trips}
          onAdd={(tripId, day) => attempt(() => planning.onAddToTrip(tripId, day))}
          onRemove={(tripId, itemId) => attempt(() => planning.onTakeOffTrip(tripId, itemId))}
          onNewTrip={planning.onNewTrip}
        />
      )}
      {(canEdit || error) && <div className="panel-footer">
        {error && <p className="error" role="alert">{error}</p>}
        {planning && (
          <button
            className="button add-to-trip"
            aria-expanded={pickingTrip}
            // Without a trip there is nothing to choose from yet.
            onClick={() => (planning.plan.trips.length === 0 ? planning.onNewTrip() : setPickingTrip(!pickingTrip))}
          >
            <CalendarPlus size={18} aria-hidden="true" /> Add to trip
          </button>
        )}
        <ConfirmButton
          iconOnly
          label="Delete"
          icon={<Trash2 size={18} aria-hidden="true" />}
          onConfirm={() => attempt(onDelete)}
        />
        <button className="button icon-only" aria-label="Edit" title="Edit" onClick={onEdit}><Pencil size={18} aria-hidden="true" /></button>
      </div>}
    </section>
  )
}

function getSiteName(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'Link'
  }
}

function getGoogleMapsUrl({ lat, lng, google_place_id }) {
  const place = google_place_id ? `&query_place_id=${encodeURIComponent(google_place_id)}` : ''
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}${place}`
}
