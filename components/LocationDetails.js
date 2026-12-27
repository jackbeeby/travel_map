import { useState } from 'react'
import { Check, Clapperboard, ExternalLink, Navigation, Pencil, Trash2, X } from 'lucide-react'
import { getCategory } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'
import HoldButton from './HoldButton.js'
import Initials from './Initials.js'
import MediaStrip from './MediaStrip.js'

// `reel` is the one whose places are being added, if any.
export default function LocationDetails({ location, canEdit, reel, onAddReel, onOpenMedia, onUpload, onEdit, onDelete, onClose }) {
  const [error, setError] = useState('')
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
        {location.added_by && (
          <p className="added-by muted"><Initials person={location.added_by} /> Added by {location.added_by.name}</p>
        )}
      </div>

      {canEdit && <div className="panel-footer">
        {error && <p className="error" role="alert">{error}</p>}
        <HoldButton
          label="Hold to delete"
          readyLabel="Let go to delete"
          icon={<Trash2 size={16} aria-hidden="true" />}
          onHeld={() => attempt(onDelete)}
        />
        <button className="button primary" onClick={onEdit}><Pencil size={16} aria-hidden="true" /> Edit</button>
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
