'use client'

import { useCallback, useMemo, useState } from 'react'
import { APIProvider } from '@vis.gl/react-google-maps'
import { List, Map as MapIcon, MapPinPlus, Upload, X } from 'lucide-react'
import { isInBounds } from '../lib/geo.js'
import { useLocations } from '../lib/useLocations.js'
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

  const [activeCategories, setActiveCategories] = useState([]) // empty means all
  const [view, setView] = useState(null) // { bounds, zoom } of the map
  const [target, setTarget] = useState(null) // where the map should move to next
  const [listOpen, setListOpen] = useState(true)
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

  const closePanel = useCallback(() => {
    setSelectedId(null)
    setForm(null)
  }, [])

  const select = useCallback((id) => {
    setForm(null)
    setDroppingPin(false)
    setSelectedId(id)
  }, [])

  const openForm = useCallback((location) => {
    setSelectedId(null)
    setDroppingPin(false)
    setForm(location)
  }, [])

  // From the list or search: the pin may be off screen, so move there as well.
  function goToLocation(location) {
    select(location.id)
    // A filter must not hide the place you just asked for.
    if (activeCategories.length && !activeCategories.includes(location.category)) setActiveCategories([])
    if (!view || !isInBounds(view.bounds, location)) {
      setTarget({ lat: location.lat, lng: location.lng, zoom: Math.max(view?.zoom || 0, 13) })
    }
  }

  async function saveForm(location) {
    const saved = await save(location)
    setForm(null)
    setSelectedId(saved.id)
    if (activeCategories.length && !activeCategories.includes(saved.category)) setActiveCategories([])
  }

  async function deleteSelected() {
    await remove(selected.id)
    setSelectedId(null)
  }

  return (
    <div className="app">
      <header className="top-bar">
        <SearchBox
          locations={locations}
          view={view}
          onGoTo={setTarget}
          onPick={openForm}
          onPickSaved={goToLocation}
          onQuickAdd={save}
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

      <main className={listOpen ? 'split' : 'split list-hidden'}>
        {listOpen && (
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
        )}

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
            onViewChange={setView}
            onSelect={select}
            onNewPlace={openForm}
            onMovePin={(position) => setForm((current) => current && { ...current, ...position })}
            onBackgroundClick={closePanel}
            onError={setMessage}
          />

          <button className="button list-toggle" onClick={() => setListOpen(!listOpen)}>
            {listOpen ? <MapIcon size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
            {listOpen ? 'Hide list' : `Show list (${visible.length})`}
          </button>

          {droppingPin && <p className="map-hint">Click the map where the place is</p>}
        </section>

        {form && <LocationForm form={form} onChange={setForm} onSave={saveForm} onCancel={closePanel} />}
        {!form && selected && (
          <LocationDetails
            key={selected.id}
            location={selected}
            onEdit={() => openForm(selected)}
            onDelete={deleteSelected}
            onClose={closePanel}
          />
        )}
      </main>

      {importOpen && (
        <ImportDialog
          locations={locations}
          onImport={addMany}
          onClose={() => setImportOpen(false)}
          onShow={(viewport) => setTarget({ viewport })}
        />
      )}

      {message && (
        <div className="toast" role="alert">
          {message}
          <button className="icon-button" aria-label="Dismiss" onClick={() => setMessage('')}>
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  )
}
