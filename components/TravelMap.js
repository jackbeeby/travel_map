'use client'

import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'
import { APIProvider } from '@vis.gl/react-google-maps'
import { Clapperboard, List, Map as MapIcon, MapPinned, MapPinPlus, Settings, X } from 'lucide-react'
import { isInBounds } from '../lib/geo.js'
import { dropUnfinished } from '../lib/locations.js'
import { MapApi } from '../lib/mapApi.js'
import { useAutosave } from '../lib/useAutosave.js'
import { useLocations } from '../lib/useLocations.js'
import { usePresence } from '../lib/usePresence.js'
import CategoryFilter from './CategoryFilter.js'
import ImportDialog from './ImportDialog.js'
import InboxDialog from './InboxDialog.js'
import LocationForm from './LocationForm.js'
import LocationDetails from './LocationDetails.js'
import LocationList from './LocationList.js'
import MapView from './MapView.js'
import MediaViewer from './MediaViewer.js'
import ReelPanel from './ReelPanel.js'
import SearchBox from './SearchBox.js'

// `map` is { slug, name }. Without `canEdit` it can only be looked at. (`mapId` is Google's
// name for the style of the map.) `startImport` opens the import straight away.
export default function TravelMap({ map, canEdit, apiKey, mapId, hasStorage, startImport }) {
  const base = `/api/maps/${map.slug}`
  const app = (
    <MapApi value={base}>
      <App
        map={map}
        base={base}
        canEdit={canEdit}
        hasKey={Boolean(apiKey)}
        mapId={mapId}
        hasStorage={hasStorage}
        startImport={startImport && canEdit}
      />
    </MapApi>
  )
  return apiKey ? <APIProvider apiKey={apiKey}>{app}</APIProvider> : app
}

function App({ map, base, canEdit, hasKey, mapId, hasStorage, startImport }) {
  const {
    locations, inbox, status, reload, save, remove, addMany, uploadMedia, linkMedia, unlinkMedia, removeMedia, downloadMedia,
  } = useLocations(base)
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
  const [importOpen, setImportOpen] = useState(startImport)
  const [inboxOpen, setInboxOpen] = useState(false)
  const [reelId, setReelId] = useState(null) // the reel whose places are being added
  const [openMedia, setOpenMedia] = useState(null) // { locationId, itemId } shown large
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
  const reelPlaces = useMemo(
    () => locations.filter((location) => location.media.some((item) => item.id === reelId)),
    [locations, reelId],
  )
  // In the inbox, or on a place once it has one.
  const reel = [...inbox, ...reelPlaces.flatMap((location) => location.media)].find((item) => item.id === reelId)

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
  // The reel gives way to a place, and to the map while you drop a pin.
  const panel = useMemo(() => {
    if (form) return { key: 'form', form }
    if (selected) return { key: selected.id, selected }
    if (reel && !droppingPin) return { key: 'reel', reel }
    return null
  }, [form, selected, reel, droppingPin])
  const [shownPanel, panelLeaving] = usePresence(panel)
  const [inboxShown, inboxLeaving] = usePresence(inboxOpen)
  const [mediaShown, mediaLeaving] = usePresence(openMedia)
  const mediaLocation = mediaShown && locations.find((location) => location.id === mediaShown.locationId)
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
    await addReelTo(saved.id)
    setForm(null)
    // With a reel, go back to it for the next place.
    setSelectedId(reel ? null : saved.id)
    showCategory(saved.category)
  }

  // The + in the search: already saved, but open to change the name, category and so on.
  async function quickAdd(location) {
    const saved = await save(location)
    await addReelTo(saved.id)
    openForm(saved)
    showCategory(saved.category)
  }

  // The place is saved by now, so a problem here must not stop the rest.
  async function addReelTo(locationId) {
    if (!reel) return
    try {
      await linkMedia(reel.id, locationId)
    } catch (problem) {
      setMessage(`The place is saved, but without the reel: ${problem.message}`)
    }
  }

  function startReel(id) {
    closePanel()
    setInboxOpen(false)
    setOpenMedia(null)
    setReelId(id)
  }

  async function deleteReel() {
    await removeMedia(reel.id)
    setReelId(null)
  }

  // What the details and the form need to show and add photos of a saved place.
  const mediaProps = (locationId) => ({
    onOpenMedia: (itemId) => setOpenMedia({ locationId, itemId }),
    onUpload: hasStorage && canEdit ? (file) => uploadMedia(file, locationId) : undefined,
  })

  function closeImport() {
    setImportOpen(false)
    // Or it would open again when the page is reloaded.
    if (startImport) window.history.replaceState(null, '', window.location.pathname)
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
          <MapPinned size={26} aria-hidden="true" /> <span>{map.name}</span>
        </div>
        <SearchBox
          locations={locations}
          view={view}
          onGoTo={setTarget}
          onPick={canEdit ? openForm : closePanel}
          onPickSaved={goToLocation}
          onQuickAdd={canEdit ? quickAdd : undefined}
        />
        <div className="top-actions">
          {canEdit && (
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
          )}
          {hasStorage && canEdit && (
            <button className="button" onClick={() => setInboxOpen(true)}>
              <Clapperboard size={18} aria-hidden="true" /> <span>Reels</span>
              {inbox.length > 0 && <small className="badge">{inbox.length}</small>}
            </button>
          )}
          <a className="button" href={`/${map.slug}/settings`}>
            <Settings size={18} aria-hidden="true" /> <span>Settings</span>
          </a>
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
            onImport={canEdit ? () => setImportOpen(true) : undefined}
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
            onNewPlace={canEdit ? openForm : closePanel}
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
            key={shownPanel.key}
            className={panelLeaving ? 'panel-place leaving' : 'panel-place'}
            inert={panelLeaving}
          >
            {shownPanel.form && (
              <LocationForm
                form={shownPanel.form}
                media={locations.find((location) => location.id === shownPanel.form.id)?.media}
                saveState={saveState}
                {...mediaProps(shownPanel.form.id)}
                onChange={changeForm}
                onAdd={addNew}
                onClose={closePanel}
              />
            )}
            {shownPanel.selected && (
              <LocationDetails
                location={shownPanel.selected}
                canEdit={canEdit}
                reel={reel}
                onAddReel={() => linkMedia(reel.id, shownPanel.selected.id)}
                {...mediaProps(shownPanel.selected.id)}
                onEdit={() => openForm(shownPanel.selected)}
                onDelete={deleteSelected}
                onClose={closePanel}
              />
            )}
            {shownPanel.reel && (
              <ReelPanel
                reel={shownPanel.reel}
                places={reelPlaces}
                onOpenPlace={goToLocation}
                onDownload={downloadMedia}
                onDelete={deleteReel}
                onClose={() => setReelId(null)}
              />
            )}
          </div>
        )}
      </main>

      {inboxShown && (
        <InboxDialog
          reels={inbox}
          leaving={inboxLeaving}
          onChoose={startReel}
          onUpload={uploadMedia}
          onDelete={removeMedia}
          onClose={() => setInboxOpen(false)}
        />
      )}

      {mediaLocation && (
        <MediaViewer
          location={mediaLocation}
          itemId={mediaShown.itemId}
          canEdit={canEdit}
          leaving={mediaLeaving}
          onShow={(itemId) => setOpenMedia({ locationId: mediaLocation.id, itemId })}
          onRemove={(item) => unlinkMedia(item.id, mediaLocation.id)}
          onDownload={downloadMedia}
          onUseReel={startReel}
          onClose={() => setOpenMedia(null)}
        />
      )}

      {importShown && (
        <ImportDialog
          locations={locations}
          leaving={importLeaving}
          onImport={addMany}
          onClose={closeImport}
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
