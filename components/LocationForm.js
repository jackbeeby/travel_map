import { useState } from 'react'
import { X } from 'lucide-react'
import { CATEGORIES } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'

// Adds a new location, or edits one when `form` has an id. The values live in
// TravelMap because dragging the pin on the map changes them too.
export default function LocationForm({ form, onChange, onSave, onCancel }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isNew = !form.id

  const setField = (field) => (event) => onChange({ ...form, [field]: event.target.value })

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave(form)
    } catch (problem) {
      setError(problem.message)
      setSaving(false)
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <div className="panel-header">
        <h2>{isNew ? 'Add a place' : 'Edit place'}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={onCancel}><X size={20} /></button>
      </div>

      <div className="panel-body">
        <label>
          Name
          <input value={form.name} onChange={setField('name')} required maxLength={200} autoFocus={!form.name} />
        </label>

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
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="button" onClick={onCancel}>Cancel</button>
        <button className="button primary" disabled={saving}>
          {saving ? 'Saving…' : isNew ? 'Add to map' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
