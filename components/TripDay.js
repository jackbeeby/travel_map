import { Fragment } from 'react'
import { GripVertical, Link as LinkIcon, Map as MapIcon, NotebookPen, Plus, X } from 'lucide-react'
import { getCategory } from '../lib/categories.js'
import { formatDay } from '../lib/formatDay.js'
import { getDate, getDayName } from '../lib/tripRules.js'
import AddToDay from './AddToDay.js'
import CategoryIcon from './CategoryIcon.js'
import MediaThumb from './MediaThumb.js'

// One day of the timeline, or the ideas without a day when `day` is null.
// `isAdding` shows the search under the +.
export default function TripDay({
  trip, day, places, drag, isAdding, onStartDrag, onOpenItem, onOpenPhoto, onRemoveItem, onMove, onAdd, onCloseAdd, onPick, onNote, onShowOnMap,
}) {
  const items = trip.items.filter((item) => item.day === day)
  const over = drag?.over && drag.over.day === day ? drag.over : null
  // The line that shows where it will land, among the others.
  const others = items.filter((item) => item.id !== drag?.payload.itemId)
  const isDropBefore = (item) => over && others[over.index] === item
  const isDropLast = over && over.index >= others.length
  const name = day === null ? 'Ideas' : getDayName(trip, day)

  return (
    <section className={`trip-day ${day === null ? 'ideas' : ''} ${over ? 'over' : ''}`} data-drop-day={day ?? ''} aria-label={name}>
      <header>
        <h3>{name}</h3>
        <span className="muted">{day === null ? 'No day yet' : formatDay(getDate(trip, day))}</span>
        {items.some((item) => places.has(item.location_id)) && (
          <button className="icon-button" aria-label={`Show ${name} on the map`} title="Show on the map" onClick={() => onShowOnMap(day)}><MapIcon size={18} /></button>
        )}
        <button className="icon-button add" aria-label={`Add to ${name}`} title={`Add to ${name}`} onClick={() => onAdd(day)}><Plus size={20} /></button>
      </header>

      {isAdding && <AddToDay places={[...places.values()]} onPick={onPick} onNote={onNote} onClose={onCloseAdd} />}

      <ul>
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {isDropBefore(item) && <li className="drop-line" />}
            <TripItem
              trip={trip}
              item={item}
              place={places.get(item.location_id)}
              isDragged={drag?.payload.itemId === item.id}
              onStartDrag={onStartDrag}
              onOpen={() => onOpenItem(item)}
              onOpenPhoto={(photoId) => onOpenPhoto(item, photoId)}
              onRemove={() => onRemoveItem(item)}
              onMove={(steps) => index + steps >= 0 && index + steps < items.length && onMove(item.id, day, index + steps)}
            />
          </Fragment>
        ))}
        {isDropLast && <li className="drop-line" />}
      </ul>
    </section>
  )
}

function TripItem({ trip, item, place, isDragged, onStartDrag, onOpen, onOpenPhoto, onRemove, onMove }) {
  const isNote = item.kind === 'note'
  const title = place?.name || item.title
  const payload = { tripId: trip.id, itemId: item.id, label: title }

  return (
    <li
      className={`trip-item ${item.kind} ${isDragged ? 'dragged' : ''}`}
      style={place && { '--color': getCategory(place.category).color }}
      data-item={item.id}
      onPointerDown={(event) => event.pointerType === 'mouse' && onStartDrag(event, payload)}
    >
      <div className="trip-item-body">
        <button className="trip-item-main" disabled={!isNote && !place} onClick={onOpen}>
          <span className="trip-icon">{isNote ? <NotebookPen size={18} aria-hidden="true" /> : <CategoryIcon category={place?.category} />}</span>
          <span className="trip-text">
            <strong>{title}</strong>
            {!isNote && !place && <span className="muted">No longer on the map</span>}
            {isNote && item.notes && <span className="trip-notes muted">{item.notes}</span>}
          </span>
        </button>
        {isNote && (item.link || item.media.length > 0) && (
          <div className="trip-extras">
            {item.link && <a href={item.link} target="_blank" rel="noreferrer" draggable={false}><LinkIcon size={14} aria-hidden="true" /> {getSiteName(item.link)}</a>}
            {item.media.map((photo, index) => (
              <button key={photo.id} className="trip-photo" aria-label={`Photo ${index + 1} of ${title}`} onClick={() => onOpenPhoto(photo.id)}><MediaThumb item={photo} /></button>
            ))}
          </div>
        )}
      </div>
      {!isNote && <button className="icon-button trip-remove" aria-label={`Take ${title} off the trip`} title="Take off the trip" onClick={onRemove}><X size={16} /></button>}
      {/* With a finger only this drags, so that the rest can scroll. */}
      <button
        className="trip-grip"
        aria-label={`Move ${title}. Use the arrow keys, or drag`}
        onPointerDown={(event) => {
          event.stopPropagation()
          onStartDrag(event, payload)
        }}
        onKeyDown={(event) => {
          const steps = { ArrowUp: -1, ArrowDown: 1 }[event.key]
          if (!steps) return
          event.preventDefault()
          onMove(steps)
        }}
      >
        <GripVertical size={18} />
      </button>
    </li>
  )
}

const getSiteName = (link) => new URL(link).hostname.replace(/^www\./, '')
