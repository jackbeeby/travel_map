import { useEffect, useRef, useState } from 'react'
import { NotebookPen } from 'lucide-react'
import { getCategory } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'

const MAX_RESULTS = 6

// Appears under the + of a day: find a place that is on the map, or make a note. It goes
// away when you press anything else.
export default function AddToDay({ places, onPick, onNote, onClose }) {
  const box = useRef(null)
  const input = useRef(null)
  const [text, setText] = useState('')
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  const results = words.length === 0 ? [] : places
    .filter(({ name, address }) => words.every((word) => `${name} ${address}`.toLowerCase().includes(word)))
    .slice(0, MAX_RESULTS)

  useEffect(() => {
    box.current.scrollIntoView({ block: 'nearest' })
    const onPointerDown = (event) => !box.current?.contains(event.target) && onClose()
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [onClose])

  function pick(place) {
    onPick(place)
    setText('') // ready for the next one
    input.current.focus()
  }

  return (
    <div className="add-to-day" ref={box} onKeyDown={(event) => event.key === 'Escape' && onClose()}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (results.length > 0) pick(results[0])
        }}
      >
        <input ref={input} value={text} placeholder="Search your map" aria-label="Search your map" autoComplete="off" autoFocus onChange={(event) => setText(event.target.value)} />
        <button type="button" className="button" onClick={() => onNote(text.trim())}><NotebookPen size={17} aria-hidden="true" /> Note</button>
      </form>
      {results.length > 0 && (
        <ul>
          {results.map((place) => (
            <li key={place.id}>
              <button className="search-result" style={{ '--color': getCategory(place.category).color }} onClick={() => pick(place)}>
                <span className="result-icon"><CategoryIcon category={place.category} /></span>
                <span className="result-text">
                  <strong>{place.name}</strong>
                  {place.address && <span className="muted">{place.address}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {words.length > 0 && results.length === 0 && <p className="muted">Not on your map. Add it there first, or make it a note.</p>}
    </div>
  )
}
