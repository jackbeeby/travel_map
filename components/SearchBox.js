import { useEffect, useRef, useState } from 'react'
import { useMapsLibrary } from '@vis.gl/react-google-maps'
import { Check, Globe, LoaderCircle, MapPin, Plus, Search, X } from 'lucide-react'
import { getCategory, guessCategory } from '../lib/categories.js'
import { parseCoordinates } from '../lib/geo.js'
import { newLocation } from '../lib/locations.js'
import { getPlaceFromSuggestion, getSuggestions, isArea } from '../lib/places.js'
import CategoryIcon from './CategoryIcon.js'

// Finds saved places, coordinates, and anything Google knows. Picking a result
// goes there. The + saves it straight away, then opens it for editing.
// Without `onQuickAdd` nothing can be added, only found.
export default function SearchBox({ locations, view, onGoTo, onPick, onPickSaved, onQuickAdd }) {
  const placesLibrary = useMapsLibrary('places')
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [predictions, setPredictions] = useState([])
  const [error, setError] = useState('')
  const [highlighted, setHighlighted] = useState(0)
  const [adding, setAdding] = useState(null) // key of the result being saved
  const box = useRef(null)
  const input = useRef(null)
  const sessionToken = useRef(null) // groups the keystrokes of one search on Google's bill

  const query = text.trim()
  const coordinates = parseCoordinates(query)

  // Ask Google once typing pauses.
  useEffect(() => {
    setHighlighted(0)
    setError('')
    if (!placesLibrary || query.length < 2 || parseCoordinates(query)) {
      setPredictions([])
      return
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      sessionToken.current ??= new placesLibrary.AutocompleteSessionToken()
      try {
        const results = await getSuggestions(placesLibrary, {
          input: query,
          sessionToken: sessionToken.current,
          // Prefer nearby results, but only once zoomed in to somewhere.
          bounds: view?.zoom >= 5 ? view.bounds : null,
        })
        if (!cancelled) setPredictions(results)
      } catch (problem) {
        if (cancelled) return
        setPredictions([])
        setError(`Google search failed: ${problem.message}`)
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
    // Moving the map should not repeat the search, so `view` is left out.
  }, [query, placesLibrary])

  // Close when clicking anywhere else.
  useEffect(() => {
    const onPointerDown = (event) => !box.current?.contains(event.target) && setOpen(false)
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  const results = getResults()

  function getResults() {
    if (!query) return []
    if (coordinates) {
      return [{
        key: 'coordinates',
        title: `${coordinates.lat}, ${coordinates.lng}`,
        subtitle: 'Go to these coordinates',
        icon: <MapPin size={18} />,
        pick: () => {
          onGoTo({ ...coordinates, zoom: 15 })
          onPick(newLocation(coordinates))
        },
      }]
    }
    const lowerQuery = query.toLowerCase()
    const saved = locations
      .filter((l) => `${l.name} ${l.address}`.toLowerCase().includes(lowerQuery))
      .slice(0, 4)
      .map((location) => ({
        key: `saved-${location.id}`,
        title: location.name,
        subtitle: ['Saved', location.address].filter(Boolean).join(' · '),
        icon: <CategoryIcon category={location.category} />,
        color: getCategory(location.category).color,
        pick: () => onPickSaved(location),
      }))
    const fromGoogle = predictions.map((prediction) => {
      const area = isArea(prediction.types)
      const category = guessCategory(prediction.types?.join(' '))
      return {
        key: prediction.placeId,
        title: prediction.mainText?.text || prediction.text.text,
        subtitle: prediction.secondaryText?.text || '',
        icon: area ? <Globe size={18} /> : <CategoryIcon category={category} />,
        color: area ? undefined : getCategory(category).color,
        saved: locations.some((l) => l.google_place_id === prediction.placeId),
        pick: () => pickPrediction(prediction, area),
        add: onQuickAdd && (() => quickAdd(prediction, area)),
      }
    })
    return [...saved, ...fromGoogle]
  }

  async function pickPrediction(prediction, area) {
    try {
      const { location, viewport } = await getPlaceFromSuggestion(prediction)
      sessionToken.current = null
      if (area && viewport) return onGoTo({ viewport })
      onGoTo({ lat: location.lat, lng: location.lng, zoom: 15 })
      onPick(location)
    } catch (problem) {
      setOpen(true)
      setError(`Google could not open that place: ${problem.message}`)
    }
  }

  async function quickAdd(prediction, area) {
    setAdding(prediction.placeId)
    setError('')
    try {
      const { location, viewport } = await getPlaceFromSuggestion(prediction)
      sessionToken.current = null
      await onQuickAdd(location)
      setOpen(false)
      onGoTo(area && viewport ? { viewport } : { lat: location.lat, lng: location.lng, zoom: 15 })
    } catch (problem) {
      setError(`Could not add that place: ${problem.message}`)
    }
    setAdding(null)
  }

  function pick(result) {
    setOpen(false)
    input.current.blur()
    result.pick()
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'ArrowDown' && results.length) {
      event.preventDefault()
      setHighlighted((highlighted + 1) % results.length)
    } else if (event.key === 'ArrowUp' && results.length) {
      event.preventDefault()
      setHighlighted((highlighted - 1 + results.length) % results.length)
    } else if (event.key === 'Enter' && results[highlighted]) {
      event.preventDefault()
      pick(results[highlighted])
    }
  }

  return (
    <div className="search" ref={box}>
      <input
        ref={input}
        type="text"
        value={text}
        placeholder="Search a place, address or coordinates"
        aria-label="Search a place, address or coordinates"
        autoComplete="off"
        enterKeyHint="search"
        onChange={(event) => {
          setText(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
      />
      {!text && <span className="search-icon"><Search size={17} strokeWidth={2.6} aria-hidden="true" /></span>}
      {text && (
        <button
          className="icon-button"
          aria-label="Clear search"
          onClick={() => {
            setText('')
            input.current.focus()
          }}
        >
          <X size={18} />
        </button>
      )}

      {open && query && (results.length > 0 || error) && (
        <ul className="search-results">
          {error && <li className="error">{error}</li>}
          {results.map((result, index) => (
            <li key={result.key} className={index === highlighted ? 'highlighted' : ''} onMouseEnter={() => setHighlighted(index)}>
              <button className="search-result" onClick={() => pick(result)}>
                <span className="result-icon" style={{ '--color': result.color }}>{result.icon}</span>
                <span className="result-text">
                  <strong>{result.title}</strong>
                  <span className="muted">{result.subtitle}</span>
                </span>
              </button>
              {result.add && <QuickAddButton result={result} saving={adding === result.key} disabled={adding !== null} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function QuickAddButton({ result, saving, disabled }) {
  if (result.saved) return <span className="quick-added"><Check size={16} aria-hidden="true" /> Saved</span>
  return (
    <button className="icon-button quick-add" disabled={disabled} aria-label={`Add ${result.title}`} title="Add to map" onClick={result.add}>
      {saving ? <LoaderCircle size={18} className="spin" /> : <Plus size={18} />}
    </button>
  )
}
