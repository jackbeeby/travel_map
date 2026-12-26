import { useState } from 'react'
import { ExternalLink, Navigation, Pencil, Trash2, X } from 'lucide-react'
import { getCategory } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'

export default function LocationDetails({ location, onEdit, onDelete, onClose }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const { label, color } = getCategory(location.category)

  async function handleDelete() {
    try {
      await onDelete()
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
        {location.address && <p className="muted">{location.address}</p>}
        {location.notes
          ? <p className="notes">{location.notes}</p>
          : <button className="link-button" onClick={onEdit}>Add notes</button>}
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

      <div className="panel-footer">
        {error && <p className="error" role="alert">{error}</p>}
        {confirming ? (
          <>
            <button className="button" onClick={() => setConfirming(false)}>Keep it</button>
            <button className="button danger" onClick={handleDelete}>Delete for good</button>
          </>
        ) : (
          <>
            <button className="button" onClick={() => setConfirming(true)}><Trash2 size={16} aria-hidden="true" /> Delete</button>
            <button className="button primary" onClick={onEdit}><Pencil size={16} aria-hidden="true" /> Edit</button>
          </>
        )}
      </div>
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
