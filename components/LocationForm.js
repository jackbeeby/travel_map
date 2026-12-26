import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { CATEGORIES } from '../lib/categories.js'
import { isValidLink } from '../lib/locations.js'
import CategoryIcon from './CategoryIcon.js'
import MediaStrip from './MediaStrip.js'

// Adds a new location, or edits one when `form` has an id. Edits are saved by
// themselves. The values live in TravelMap because dragging the pin on the map
// changes them too. `onChange` gets only the fields that changed. Photos need a place that exists.
export default function LocationForm({ form, media, saveState, onOpenMedia, onUpload, onChange, onAdd, onClose }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isNew = !form.id

  const setField = (field) => (event) => onChange({ [field]: event.target.value })

  async function handleSubmit(event) {
    event.preventDefault()
    if (!isNew) return
    setSaving(true)
    setError('')
    try {
      await onAdd(form)
    } catch (problem) {
      setError(problem.message)
      setSaving(false)
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <div className="panel-header">
        <h2>{isNew ? 'Add a place' : 'Edit place'}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>

      <div className="panel-body">
        <label>
          Name
          <input value={form.name} onChange={setField('name')} required maxLength={200} autoFocus={!form.name} />
          {!isNew && !form.name.trim() && <span className="error">A place needs a name. The old one is kept for now.</span>}
        </label>

        {media && <MediaStrip media={media} onOpen={onOpenMedia} onUpload={onUpload} />}

        <fieldset className="category-picker">
          <legend>What is it?</legend>
          {CATEGORIES.map(({ id, label, color }) => (
            <label key={id} style={{ '--color': color }}>
              <input type="radio" name="category" value={id} checked={form.category === id} onChange={setField('category')} />
              <CategoryIcon category={id} size={20} />
              {label}
            </label>
          ))}
        </fieldset>

        <label>
          Notes
          <textarea rows={4} value={form.notes} onChange={setField('notes')} placeholder="Best time to go, what to order…" />
        </label>
        <label>
          Link
          <input type="url" value={form.source_url} onChange={setField('source_url')} placeholder="https:// Instagram, TikTok, blog…" />
          {!isValidLink(form.source_url) && <span className="error">Start the link with https:// to save it.</span>}
        </label>
        <label>
          Address
          <input value={form.address} onChange={setField('address')} />
        </label>
        <p className="muted">
          {form.lat.toFixed(5)}, {form.lng.toFixed(5)}. Drag the pin to move it.
        </p>
      </div>

      <div className="panel-footer">
        {isNew ? (
          <>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="button" className="button" onClick={onClose}>Cancel</button>
            <button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Add to map'}</button>
          </>
        ) : (
          <SaveStatus state={saveState.id === form.id ? saveState : null} />
        )}
      </div>
    </form>
  )
}

function SaveStatus({ state }) {
  if (state?.error) return <p className="save-status error" role="alert">{state.error}</p>
  if (state?.status === 'saving') return <p className="save-status muted">Saving…</p>
  return (
    <p className="save-status muted">
      <Check size={16} aria-hidden="true" /> {state ? 'All changes saved' : 'Changes save automatically'}
    </p>
  )
}
