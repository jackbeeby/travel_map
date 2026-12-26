import { useEffect, useRef, useState } from 'react'
import { useMapsLibrary } from '@vis.gl/react-google-maps'
import { Copy, X } from 'lucide-react'
import { AI_PROMPT } from '../lib/aiPrompt.js'
import { findDuplicate } from '../lib/geo.js'
import { parseImport } from '../lib/importPlaces.js'
import { findPlace } from '../lib/places.js'
import ImportPreview from './ImportPreview.js'

// Two steps: choose a source, then check the places before saving them.
export default function ImportDialog({ locations, leaving, onImport, onClose, onShow }) {
  const placesLibrary = useMapsLibrary('places')
  const dialog = useRef(null)
  const isOpen = useRef(true)
  const [facilmapLink, setFacilmapLink] = useState('')
  const [pasted, setPasted] = useState('')
  const [copied, setCopied] = useState(false)
  const [rows, setRows] = useState(null) // null while choosing a source
  const [skipped, setSkipped] = useState(0)
  const [busy, setBusy] = useState('') // what is being done right now
  const [error, setError] = useState('')

  useEffect(() => {
    isOpen.current = true
    dialog.current.showModal()
    return () => {
      isOpen.current = false // stops a lookup that is still running
    }
  }, [])

  const missing = rows?.filter((row) => row.lat === null) || []
  const chosen = rows?.filter((row) => row.include && row.lat !== null) || []

  // Shows `label` while working, and any problem afterwards.
  async function run(label, work) {
    setBusy(label)
    setError('')
    try {
      await work()
    } catch (problem) {
      setError(problem.message)
    }
    setBusy('')
  }

  function readText(text) {
    const result = parseImport(text)
    setSkipped(result.skipped)
    setRows(
      result.rows.map((row, index) => {
        const duplicate = row.lat !== null && Boolean(findDuplicate(row, locations))
        return { ...row, key: index, suggested: row.category, duplicate, include: !duplicate }
      }),
    )
  }

  const loadFacilmap = () =>
    run('Getting your map…', async () => {
      const response = await fetch(`/api/facilmap?link=${encodeURIComponent(facilmapLink)}`)
      const text = await response.text()
      if (!response.ok) throw new Error(JSON.parse(text).error)
      readText(text)
    })

  const loadFile = (file) => run('Reading…', async () => readText(await file.text()))
  const loadPasted = () => run('Reading…', async () => readText(pasted))

  // One at a time, to stay well within Google's limits.
  const lookUpMissing = () =>
    run('Finding places…', async () => {
      for (const [index, row] of missing.entries()) {
        if (!isOpen.current) return
        setBusy(`Finding ${index + 1} of ${missing.length}…`)
        const found = await findPlace(placesLibrary, [row.name, row.address].filter(Boolean).join(', '))
        updateRow(row.key, found ? mergeFound(row, found.location) : { notFound: true })
      }
    })

  // Keep what the import said, and fill the gaps from Google.
  function mergeFound(row, found) {
    const category = row.category === 'other' ? found.category : row.category
    const merged = { ...found, name: row.name, category, suggested: category, notFound: false }
    const duplicate = Boolean(findDuplicate(merged, locations))
    delete merged.notes
    delete merged.source_url
    return { ...merged, duplicate, include: !duplicate }
  }

  function updateRow(key, changes) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)))
  }

  const save = () =>
    run('Adding…', async () => {
      await onImport(chosen)
      onShow(getViewport(chosen))
      onClose()
    })

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(AI_PROMPT)
      setCopied(true)
    } catch {
      // Browsers only allow this on https or localhost.
      setError('Your browser blocked copying. Open "See the prompt" and copy it from there.')
    }
  }

  return (
    <dialog
      ref={dialog}
      className={leaving ? 'import leaving' : 'import'}
      aria-labelledby="import-title"
      onClose={onClose}
      onCancel={(event) => {
        if (event.target !== dialog.current) return // the file picker was cancelled
        event.preventDefault() // closes after its animation
        onClose()
      }}
    >
      <div className="panel-header">
        <h2 id="import-title">{rows ? 'Check your places' : 'Import places'}</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>

      {!rows && (
        <div className="panel-body">
          <form
            className="source"
            onSubmit={(event) => {
              event.preventDefault()
              loadFacilmap()
            }}
          >
            <label htmlFor="facilmap-link">From FacilMap</label>
            <div className="input-row">
              <input
                id="facilmap-link"
                value={facilmapLink}
                onChange={(event) => setFacilmapLink(event.target.value)}
                placeholder="https://facilmap.org/your-map"
              />
              <button className="button primary" disabled={!facilmapLink.trim() || Boolean(busy)}>Get places</button>
            </div>
            <p className="muted">Paste the link to your map. Your map on FacilMap is not changed.</p>
          </form>

          <div className="source">
            <label htmlFor="import-file">From a file</label>
            <input
              id="import-file"
              type="file"
              accept=".geojson,.json,.csv,.tsv,.txt,.gpx,.kml"
              disabled={Boolean(busy)}
              onChange={(event) => event.target.files[0] && loadFile(event.target.files[0])}
            />
            <p className="muted">GeoJSON, CSV, GPX, KML (Google My Maps) or JSON.</p>
          </div>

          <div className="source">
            <label htmlFor="import-text">Paste a list</label>
            <textarea
              id="import-text"
              rows={6}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={'One place per line:\nBlue Lagoon, Iceland | activity | Book ahead\nIchiran Ramen, Osaka | food'}
            />
            <div className="input-row">
              <button className="button primary" disabled={!pasted.trim() || Boolean(busy)} onClick={loadPasted}>Read list</button>
              <button className="button" onClick={copyPrompt}>
                <Copy size={16} aria-hidden="true" /> {copied ? 'Copied' : 'Copy AI prompt'}
              </button>
            </div>
            <p className="muted">
              Messy notes? Give the AI prompt and your notes to any AI chat, then paste its answer here.
            </p>
            <details>
              <summary>See the prompt</summary>
              <pre>{AI_PROMPT}</pre>
            </details>
          </div>
        </div>
      )}

      {rows && <ImportPreview rows={rows} skipped={skipped} onChangeRow={updateRow} onChangeRows={setRows} />}

      <div className="panel-footer">
        {busy && <p className="muted" role="status">{busy}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {rows && (
          <>
            <button className="button" disabled={Boolean(busy)} onClick={() => setRows(null)}>Back</button>
            {missing.length > 0 && (
              <button
                className="button"
                disabled={Boolean(busy) || !placesLibrary}
                title={placesLibrary ? undefined : 'Needs a Google Maps key'}
                onClick={lookUpMissing}
              >
                Find {missing.length} on Google
              </button>
            )}
            <button className="button primary" disabled={Boolean(busy) || chosen.length === 0} onClick={save}>
              Add {chosen.length} {chosen.length === 1 ? 'place' : 'places'}
            </button>
          </>
        )}
      </div>
    </dialog>
  )
}

function getViewport(rows) {
  const lats = rows.map((row) => row.lat)
  const lngs = rows.map((row) => row.lng)
  // A little space around, so a single place is not shown at full zoom.
  const space = 0.02
  return {
    north: Math.min(Math.max(...lats) + space, 90),
    south: Math.max(Math.min(...lats) - space, -90),
    east: Math.min(Math.max(...lngs) + space, 180),
    west: Math.max(Math.min(...lngs) - space, -180),
  }
}
