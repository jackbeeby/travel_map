import { useState } from 'react'
import { Trash2, X } from 'lucide-react'
import { getCategory } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'
import DownloadButton from './DownloadButton.js'
import HoldButton from './HoldButton.js'
import { MediaPlayer } from './MediaViewer.js'

// Stays open while you add the places of one reel: every place that is added in the
// meantime gets this reel.
export default function ReelPanel({ reel, places, onOpenPlace, onDownload, onDelete, onClose }) {
  const [error, setError] = useState('')

  async function handleDelete() {
    try {
      await onDelete()
    } catch (problem) {
      setError(problem.message)
    }
  }

  return (
    <section className="panel" aria-label="Places from this reel">
      <div className="panel-header">
        <h2>Places from this reel</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>

      <div className="panel-body">
        <div className="reel-player"><MediaPlayer item={reel} /></div>
        <DownloadButton item={reel} onDownload={onDownload} />
        {places.length > 0 && (
          <ul className="reel-places">
            {places.map((place) => (
              <li key={place.id}>
                <button className="link-button" style={{ '--color': getCategory(place.category).color }} onClick={() => onOpenPlace(place)}>
                  <CategoryIcon category={place.category} size={18} /> {place.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="muted">
          Search for a place, click one on the map, or drop a pin. Every place you add gets this reel. To
          use a place you already have, open it.
        </p>
        {reel.caption && <p className="notes">{reel.caption}</p>}
      </div>

      <div className="panel-footer">
        {error && <p className="error" role="alert">{error}</p>}
        <HoldButton
          label="Hold to delete"
          readyLabel="Let go to delete"
          icon={<Trash2 size={16} aria-hidden="true" />}
          onHeld={handleDelete}
        />
        <button className="button primary" onClick={onClose}>Done</button>
      </div>
    </section>
  )
}
