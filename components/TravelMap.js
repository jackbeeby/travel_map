'use client'

import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'
import { APIProvider } from '@vis.gl/react-google-maps'
import { CalendarDays, Clapperboard, List, Map as MapIcon, MapPinned, MapPinPlus, Settings, X } from 'lucide-react'
import { isInBounds } from '../lib/geo.js'
import { isShown, NO_FILTERS } from '../lib/filters.js'
import { dropUnfinished } from '../lib/locations.js'
import { MapApi } from '../lib/mapApi.js'
import { getDayName, getPlaceIds } from '../lib/tripRules.js'
import { useAutosave } from '../lib/useAutosave.js'
import { useDrag } from '../lib/useDrag.js'
import { useLocations } from '../lib/useLocations.js'
import { usePlanActions, usePlannedPlaces } from '../lib/usePlan.js'
import { usePresence } from '../lib/usePresence.js'
import CategoryFilter from './CategoryFilter.js'
import FilterBox from './FilterBox.js'
import ImportDialog from './ImportDialog.js'
import InboxDialog from './InboxDialog.js'
import LocationForm from './LocationForm.js'
import LocationDetails from './LocationDetails.js'
import LocationList from './LocationList.js'
import MapView, { getBoundsOf } from './MapView.js'
import MediaViewer from './MediaViewer.js'
import ReelPanel from './ReelPanel.js'
import SearchBox from './SearchBox.js'
import TripPlanner from './TripPlanner.js'

// What the planner shows at first, see TripPlanner.js.
const NO_TRIP = { tripId: null, editing: false, note: null, adding: null }

// `map` is { slug, name }. Without `canEdit` it can only be looked at.
// Members (`isMember`) also have trips and hearts. (`mapId` is Google's
// name for the style of the map.) `startImport` opens the import straight away.
export default function TravelMap({ map, canEdit, isMember, apiKey, mapId, hasStorage, startImport }) {
  const base = `/api/maps/${map.slug}`
  const app = (
    <MapApi value={base}>
      <App
        map={map}
        base={base}
        canEdit={canEdit}
        isMember={isMember}
        hasKey={Boolean(apiKey)}
        mapId={mapId}
        hasStorage={hasStorage}
        startImport={startImport && canEdit}
      />
    </MapApi>
  )
  return apiKey ? <APIProvider apiKey={apiKey}>{app}</APIProvider> : app
}

function App({ map, base, canEdit, isMember, hasKey, mapId, hasStorage, startImport }) {
  const {
    locations: saved, inbox, plan, setPlan, status, reload, save, remove, addMany, uploadMedia, linkMedia, unlinkMedia, removeMedia, downloadMedia,
  } = useLocations(base, isMember)
  const locations = usePlannedPlaces(saved, plan)
  const planActions = usePlanActions(base, setPlan, reload)
  const { state: saveState, saveSoon, saveNow, forget, dismiss } = useAutosave(save)

  const [activeCategories, setActiveCategories] = useState([]) // empty means all
  const [filters, setFilters] = useState(NO_FILTERS)
  const [plannerOpen, setPlannerOpen] = useState(false)
  const [plannerWide, setPlannerWide] = useState(false) // the map has made room for it
  const [planView, setPlanView] = useState(NO_TRIP)
  const [focus, setFocus] = useState(null) // { tripId, day }: only show those places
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
  const [openMedia, setOpenMedia] = useState(null) // { locationId, itemId } shown large, or { tripId, noteId, itemId }
  const [message, setMessage] = useState('')

  const focusTrip = focus && plan?.trips.find((trip) => trip.id === focus.tripId)
  const filtered = useMemo(() => {
    if (focusTrip) {
      const ids = getPlaceIds(focusTrip, focus.day)
      return locations.filter((location) => ids.has(location.id))
    }
    const shown = locations.filter((location) => isShown(location, activeCategories, filters))
    if (filters.fade.length === 0) return shown
    return shown.map((location) => (filters.fade.includes(location.status) ? { ...location, faded: true } : location))
  }, [locations, activeCategories, filters, focusTrip, focus])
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

  // The same for the planner, which slides over the other side.
  useEffect(() => {
    if (!plannerOpen) return
    const timer = setTimeout(() => setPlannerWide(true), 480)
    return () => clearTimeout(timer)
  }, [plannerOpen])

  function openPlanner() {
    setPlannerOpen(true)
    // Without room for both, the list makes way, or there would be no map left.
    if (listOpen && window.innerWidth < 1200 && !isPhone()) toggleList()
  }

  function closePlanner() {
    setPlannerWide(false)
    setPlannerOpen(false)
  }

  // What the side panel shows. It stays a moment longer to animate out.
  // The reel gives way to a place, and to the map while you drop a pin.
  const panel = useMemo(() => {
    if (form) return { key: 'form', form }
    if (selected) return { key: selected.id, selected }
    if (reel && !droppingPin) return { key: 'reel', reel }
    return null
  }, [form, selected, reel, droppingPin])
  const [shownPanel, panelLeaving] = usePresence(panel)
  const [plannerShown, plannerLeaving] = usePresence(plannerOpen, 300)
  const [inboxShown, inboxLeaving] = usePresence(inboxOpen)
  const [mediaShown, mediaLeaving] = usePresence(openMedia)
  const mediaNote = mediaShown?.noteId && plan?.trips.find((trip) => trip.id === mediaShown.tripId)?.items.find((item) => item.id === mediaShown.noteId)
  const mediaOwner = mediaNote ? { name: mediaNote.title, media: mediaNote.media } : mediaShown && locations.find((location) => location.id === mediaShown.locationId)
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
  function reveal(place) {
    if (focusTrip && !getPlaceIds(focusTrip, focus.day).has(place.id)) setFocus(null)
    if (isShown(place, activeCategories, filters)) return
    setActiveCategories([])
    setFilters(NO_FILTERS)
  }

  // From the list or search: the pin may be off screen, so move there as well.
  function goToLocation(location) {
    select(location.id)
    reveal(location)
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
    if (changes.category) reveal({ ...locations.find((location) => location.id === form.id), ...changes })
  }

  async function addNew(location) {
    const saved = await save(location)
    await addReelTo(saved.id)
    setForm(null)
    // With a reel, go back to it for the next place.
    setSelectedId(reel ? null : saved.id)
    reveal(saved)
  }

  // The + in the search: already saved, but open to change the name, category and so on.
  async function quickAdd(location) {
    const saved = await save(location)
    await addReelTo(saved.id)
    openForm(saved)
    reveal(saved)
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

  const changePlanView = useCallback((changes) => setPlanView((current) => ({ ...current, ...changes })), [])

  function startTrip() {
    setPlanView({ ...NO_TRIP, editing: true })
    openPlanner()
    closePanel() // it would lie on top
  }

  const addPlaceToTrip = (tripId, location, day, index) => planActions.saveItem(tripId, {
    kind: 'place', location_id: location.id, title: location.name, day, index,
  })

  // For what has no place of its own to show a problem.
  async function attempt(work) {
    try {
      await work()
    } catch (problem) {
      setMessage(problem.message)
    }
  }

  const { drag, startDrag } = useDrag((payload, { day, index }) => {
    attempt(() => (payload.itemId
      ? planActions.moveItem(payload.tripId, payload.itemId, day, index)
      : addPlaceToTrip(payload.tripId, payload.location, day, index)))
  })

  // `day` is a number, null for the ideas, or 'all'.
  function showOnMap(tripId, day) {
    const ids = getPlaceIds(plan.trips.find((trip) => trip.id === tripId), day)
    const places = locations.filter((location) => ids.has(location.id))
    if (places.length === 0) return setMessage('There are no places from the map on it yet.')
    closePanel()
    setFocus({ tripId, day })
    if (isPhone()) closePlanner()
    setTarget(places.length === 1 ? { lat: places[0].lat, lng: places[0].lng, zoom: 13 } : { viewport: getBoundsOf(places), padding: 70 })
  }

  // What the panel of a place needs for hearts and trips.
  const planning = plan && selected && {
    plan,
    onFavourite: (isOn) => planActions.setFavourite(selected.id, isOn),
    onAddToTrip: (tripId, day) => addPlaceToTrip(tripId, selected, day),
    onTakeOffTrip: planActions.removeItem,
    onNewTrip: startTrip,
  }

  // What the details and the form need to show and add photos of a saved place.
  const mediaProps = (locationId) => ({
    onOpenMedia: (itemId) => setOpenMedia({ locationId, itemId }),
    onUpload: canEdit ? (file) => uploadMedia(file, locationId) : undefined,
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
              className={droppingPin ? 'button icon-only active' : 'button icon-only'}
              disabled={!hasKey}
              aria-label="Drop a pin"
              title="Drop a pin"
              onClick={() => {
                closePanel()
                setDroppingPin(!droppingPin)
              }}
            >
              <MapPinPlus size={20} aria-hidden="true" />
            </button>
          )}
          {canEdit && (
            <button className="button icon-only" aria-label="Reels" title="Reels" onClick={() => setInboxOpen(true)}>
              <Clapperboard size={20} aria-hidden="true" />
              {inbox.length > 0 && <small className="badge">{inbox.length}</small>}
            </button>
          )}
          {plan && (
            <button
              className={plannerOpen ? 'button icon-only active' : 'button icon-only'}
              aria-label="Trips"
              aria-pressed={plannerOpen}
              title="Trips"
              onClick={() => (plannerOpen ? closePlanner() : openPlanner())}
            >
              <CalendarDays size={20} aria-hidden="true" />
            </button>
          )}
          <a className="button icon-only" aria-label="Settings" title="Settings" href={`/${map.slug}/settings`}>
            <Settings size={20} aria-hidden="true" />
          </a>
        </div>
      </header>

      <CategoryFilter locations={locations} active={activeCategories} onChange={setActiveCategories}>
        {plan && <FilterBox people={plan.people} me={plan.me} filters={filters} onChange={setFilters} />}
      </CategoryFilter>

      <main className={`split ${listOpen ? '' : 'list-hidden'} ${mapWide ? 'map-wide' : ''} ${plannerOpen ? 'planner-open' : ''} ${plannerWide ? 'planner-wide' : ''}`}>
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
            onDragStart={plannerOpen && planView.tripId ? (event, location) => startDrag(event, { tripId: planView.tripId, location, label: location.name }) : undefined}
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

          <div className="map-buttons">
            {/* Not next to the planner, where it is easily pressed by accident. */}
            {!plannerOpen && (
              <button className="button" onClick={toggleList}>
                {listOpen ? <MapIcon size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
                {listOpen ? 'Hide list' : `Show list (${visible.length})`}
              </button>
            )}
            {focusTrip && (
              <span className="button active focus-chip">
                <button onClick={openPlanner}>{focusTrip.name}{focus.day !== 'all' && ` · ${focus.day === null ? 'Ideas' : getDayName(focusTrip, focus.day)}`}</button>
                <button aria-label="Show all places again" title="Show all places again" onClick={() => setFocus(null)}><X size={18} /></button>
              </span>
            )}
          </div>

          {droppingPin && <p className="map-hint">Click the map where the place is</p>}
        </section>

        {plannerShown && plan && (
          <TripPlanner
            plan={plan}
            locations={locations}
            view={planView}
            drag={drag}
            leaving={plannerLeaving}
            actions={planActions}
            onView={changePlanView}
            onStartDrag={startDrag}
            onAddPlace={(tripId, location, day) => attempt(() => addPlaceToTrip(tripId, location, day))}
            onRemoveItem={(tripId, id) => attempt(() => planActions.removeItem(tripId, id))}
            onOpenPhoto={(tripId, noteId, itemId) => setOpenMedia({ tripId, noteId, itemId })}
            onOpenPlace={(location) => {
              if (isPhone()) closePlanner()
              goToLocation(location)
            }}
            onShowOnMap={showOnMap}
            onClose={closePlanner}
          />
        )}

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
                planning={planning}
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
          hasStorage={hasStorage}
          leaving={inboxLeaving}
          onChoose={startReel}
          onUpload={uploadMedia}
          onDelete={removeMedia}
          onClose={() => setInboxOpen(false)}
        />
      )}

      {mediaOwner && (
        <MediaViewer
          location={mediaOwner}
          itemId={mediaShown.itemId}
          canEdit={canEdit}
          leaving={mediaLeaving}
          onShow={(itemId) => setOpenMedia({ ...mediaShown, itemId })}
          onRemove={(item) => (mediaNote ? planActions.removePhoto(mediaShown.tripId, mediaNote.id, item.id) : unlinkMedia(item.id, mediaOwner.id))}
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

const isPhone = () => window.matchMedia('(max-width: 760px)').matches
