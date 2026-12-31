import { Heart } from 'lucide-react'
import { getCategory } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'
import MediaThumb from './MediaThumb.js'

// With `onDragStart`, places can be dragged to a trip with the mouse.
export default function LocationList({ locations, total, status, selectedId, onHover, onSelect, onRetry, onImport, onDragStart }) {
  return (
    <aside className="list" aria-label="Places in view">
      <h1>{getHeading(status, locations.length)}</h1>

      {status === 'error' && (
        <div className="empty">
          <p>Your places could not be loaded. Check that the database is running.</p>
          <button className="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      {status === 'ready' && total === 0 && (
        <div className="empty">
          {onImport ? (
            <>
              <p>Search for a place above to add your first one, or bring in the ones you already have.</p>
              <button className="button primary" onClick={onImport}>Import places</button>
            </>
          ) : <p>There are no places on this map yet.</p>}
        </div>
      )}
      {status === 'ready' && total > 0 && locations.length === 0 && (
        <p className="empty">Zoom out or move the map to find your places.</p>
      )}

      {status === 'loading' && (
        <div aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="card ghost">
              <span className="card-icon" />
              <span className="card-text"><i /><i /></span>
            </div>
          ))}
        </div>
      )}

      <ul>
        {locations.map((location) => {
          const { label, color } = getCategory(location.category)
          const cover = location.media.find((item) => item.status === 'ready')
          return (
            <li key={location.id}>
              <button
                className={`card ${location.id === selectedId ? 'selected' : ''} ${location.faded ? 'faded' : ''}`}
                style={{ '--color': color }}
                onClick={() => onSelect(location)}
                onPointerDown={(event) => event.pointerType === 'mouse' && onDragStart?.(event, location)}
                onMouseEnter={() => onHover(location.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(location.id)}
                onBlur={() => onHover(null)}
              >
                <span className="card-icon">
                  {cover && <MediaThumb item={cover} />}
                  <CategoryIcon category={location.category} size={cover ? 14 : 26} />
                </span>
                <span className="card-text">
                  <strong>{location.name}</strong>
                  <span className="muted">{[label, location.address].filter(Boolean).join(' · ')}</span>
                  {location.notes && <span className="card-notes">{location.notes}</span>}
                </span>
                {location.heart && <Heart className={`heart ${location.heart}`} size={18} aria-label={location.heart === 'mine' ? 'Your favourite' : 'Favourite of someone else'} />}
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

function getHeading(status, count) {
  if (status === 'loading') return 'Loading places…'
  if (count === 0) return 'No places in view'
  return count === 1 ? '1 place in view' : `${count} places in view`
}
