'use client'

import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'
import { APIProvider } from '@vis.gl/react-google-maps'
import { List, Map as MapIcon, MapPinned, MapPinPlus, Upload, X } from 'lucide-react'
import { isInBounds } from '../lib/geo.js'
import { dropUnfinished } from '../lib/locations.js'
import { useAutosave } from '../lib/useAutosave.js'
import { useLocations } from '../lib/useLocations.js'
import { usePresence } from '../lib/usePresence.js'
import CategoryFilter from './CategoryFilter.js'
import ImportDialog from './ImportDialog.js'
import LocationForm from './LocationForm.js'
import LocationDetails from './LocationDetails.js'
import LocationList from './LocationList.js'
import MapView from './MapView.js'
import SearchBox from './SearchBox.js'

export default function TravelMap({ apiKey, mapId }) {
  const app = <App hasKey={Boolean(apiKey)} mapId={mapId} />
  return apiKey ? <APIProvider apiKey={apiKey}>{app}</APIProvider> : app
}

function App({ hasKey, mapId }) {
  const { locations, status, reload, save, remove, addMany } = useLocations()
  const { state: saveState, saveSoon, saveNow, forget, dismiss } = useAutosave(save)

  const [activeCategories, setActiveCategories] = useState([]) // empty means all
  const [view, setView] = useState(null) // { bounds, zoom } of the map
  const [target, setTarget] = useState(null) // where the map should move to next
  const [listOpen, setListOpen] = useState(true)
  const [mapWide, setMapWide] = useState(false) // the map uses the space of the list
  const [selectedId, setSelectedId] = useState(null)
  const [hoveredId, setHoveredId] = useState(null)
  const [form, setForm] = useState(null) // the location being added or edited
  const [droppingPin, setDroppingPin] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [message, setMessage] = useState('')

  const filtered = useMemo(
    () => locations.filter((l) => activeCategories.length === 0 || activeCategories.includes(l.category)),
    [locations, activeCategories],
  )
  // The list shows exactly what is visible on the map.
  const visible = useMemo(
    () => (view ? filtered.filter((location) => isInBounds(view.bounds, location)) : filtered),
    [filtered, view],
  )
  const selected = locations.find((location) => location.id === selectedId)

  // The list slides over the map, and the map changes size only once: before the
  // list leaves, or after it is back. Resizing a map in every frame is slow.
  function toggleList() {
    if (listOpen) setMapWide(true)
    setListOpen(!listOpen)
  }
  useEffect(() => {
    if (!listOpen) return
    const timer = setTimeout(() => setMapWide(false), 480)
    return () => clearTimeout(timer)
  }, [listOpen])

  // What the side panel shows. It stays a moment longer to animate out.
  const panel = useMemo(() => (form ? { form } : selected ? { selected } : null), [form, selected])
  const [shownPanel, panelLeaving] = usePresence(panel)
  const [importShown, importLeaving] = usePresence(importOpen)
  // The form shows its own problems. This is for when it is already closed.
  const unsaved = locations.find((location) => location.id === saveState.id)
  const saveProblem =
    saveState.error && saveState.id !== form?.id ? `${unsaved?.name || 'A place'}: ${saveState.error}` : ''
  const [shownMessage, messageLeaving] = usePresence(message || saveProblem)

  // Not urgent: the map keeps moving while the list catches up.
  const changeView = useCallback((next) => startTransition(() => setView(next)), [])

  const closePanel = useCallback(() => {
    saveNow()
    setSelectedId(null)
    setForm(null)
  }, [saveNow])

  const select = useCallback((id) => {
    saveNow()
    setForm(null)
    setDroppingPin(false)
    setSelectedId(id)
  }, [saveNow])

  const openForm = useCallback((location) => {
    saveNow()
    setSelectedId(null)
    setDroppingPin(false)
    setForm(location)
  }, [saveNow])

  // A filter must not hide the place you are working with.
  function showCategory(category) {
    if (activeCategories.length > 0 && !activeCategories.includes(category)) setActiveCategories([])
  }

  // From the list or search: the pin may be off screen, so move there as well.
  function goToLocation(location) {
    select(location.id)
    showCategory(location.category)
    if (!view || !isInBounds(view.bounds, location)) {
      setTarget({ lat: location.lat, lng: location.lng, zoom: Math.max(view?.zoom || 0, 13) })
    }
  }

  // Typing in the form or dragging its pin. A place that exists already is saved
  // by itself; a new one waits for "Add to map".
  function changeForm(changes) {
    setForm({ ...form, ...changes })
    if (!form.id) return
    const finished = dropUnfinished(changes)
    if (Object.keys(finished).length > 0) saveSoon(form.id, finished)
    if (changes.category) showCategory(changes.category)
  }

  async function addNew(location) {
    const saved = await save(location)
    setForm(null)
    setSelectedId(saved.id)
    showCategory(saved.category)
  }

  // The + in the search: already saved, but open to change the name, category and so on.
  async function quickAdd(location) {
    const saved = await save(location)
    openForm(saved)
    showCategory(saved.category)
  }

  async function deleteSelected() {
    forget(selected.id)
    await remove(selected.id)
    setSelectedId(null)
  }

  return (
    <div className="app">
      <header className="top-bar">
        <div className="brand">
          <MapPinned size={26} aria-hidden="true" /> <span>Travel Map</span>
        </div>
        <SearchBox
          locations={locations}
          view={view}
          onGoTo={setTarget}
          onPick={openForm}
          onPickSaved={goToLocation}
          onQuickAdd={quickAdd}
        />
        <div className="top-actions">
          <button
            className={droppingPin ? 'button active' : 'button'}
            disabled={!hasKey}
            onClick={() => {
              closePanel()
              setDroppingPin(!droppingPin)
            }}
          >
            <MapPinPlus size={18} aria-hidden="true" /> <span>Drop a pin</span>
          </button>
          <button className="button" onClick={() => setImportOpen(true)}>
            <Upload size={18} aria-hidden="true" /> <span>Import</span>
          </button>
        </div>
      </header>

      <CategoryFilter locations={locations} active={activeCategories} onChange={setActiveCategories} />

      <main className={`split ${listOpen ? '' : 'list-hidden'} ${mapWide ? 'map-wide' : ''}`}>
        {/* Stays on the page while hidden, so that it can slide. */}
        <div className="list-slot" inert={!listOpen}>
          <LocationList
            locations={visible}
            total={locations.length}
            status={status}
            selectedId={selectedId}
            onHover={setHoveredId}
            onSelect={goToLocation}
            onRetry={reload}
            onImport={() => setImportOpen(true)}
          />
        </div>

        <section className="map-area" aria-label="Map">
          <MapView
            hasKey={hasKey}
            mapId={mapId}
            locations={filtered}
            ready={status === 'ready'}
            target={target}
            selectedId={selectedId}
            hoveredId={hoveredId}
            form={form}
            droppingPin={droppingPin}
            onViewChange={changeView}
            onSelect={select}
            onNewPlace={openForm}
            onMovePin={(position) => form && changeForm(position)}
            onBackgroundClick={closePanel}
            onError={setMessage}
          />

          <button className="button list-toggle" onClick={toggleList}>
            {listOpen ? <MapIcon size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
            {listOpen ? 'Hide list' : `Show list (${visible.length})`}
          </button>

          {droppingPin && <p className="map-hint">Click the map where the place is</p>}
        </section>

        {shownPanel && (
          <div
            key={shownPanel.form ? 'form' : shownPanel.selected.id}
            className={panelLeaving ? 'panel-place leaving' : 'panel-place'}
            inert={panelLeaving}
          >
            {shownPanel.form ? (
              <LocationForm
                form={shownPanel.form}
                saveState={saveState}
                onChange={changeForm}
                onAdd={addNew}
                onClose={closePanel}
              />
            ) : (
              <LocationDetails
                location={shownPanel.selected}
                onEdit={() => openForm(shownPanel.selected)}
                onDelete={deleteSelected}
                onClose={closePanel}
              />
            )}
          </div>
        )}
      </main>

      {importShown && (
        <ImportDialog
          locations={locations}
          leaving={importLeaving}
          onImport={addMany}
          onClose={() => setImportOpen(false)}
          onShow={(viewport) => setTarget({ viewport })}
        />
      )}

      {shownMessage && (
        <div className={messageLeaving ? 'toast leaving' : 'toast'} role="alert">
          {shownMessage}
          <button className="icon-button" aria-label="Dismiss" onClick={() => (message ? setMessage('') : dismiss())}>
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  )
}
