import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { addDays, countDays, isDate } from '../lib/timeZones.js'
import { getDayName, MAX_DAYS } from '../lib/tripRules.js'
import { useTask } from '../lib/useTask.js'
import ConfirmButton from './ConfirmButton.js'
import TaskMessage from './TaskMessage.js'

// Not a choice for now: a trip gets the zone of the device, which decides when a day is over.
const ownZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

// The settings of a trip. Without `trip` it makes a new one, with what few people
// need tucked away under Advanced.
export default function TripForm({ trip, onSave, onDelete, onClose }) {
  const [form, setForm] = useState(trip || { name: '', start_date: null, days: 7, day_one: 0, time_zone: ownZone(), home_zone: ownZone() })
  const task = useTask()
  const change = (changes) => setForm({ ...form, ...changes })
  const days = Number(form.days) || 0
  const isValid = days >= 1 && days <= MAX_DAYS
  const lost = trip ? trip.items.filter((item) => item.day !== null && item.day >= days).length : 0

  function changeEnd(end) {
    if (isDate(end)) change({ days: Math.max(countDays(form.start_date, end) + 1, 1) })
  }

  const save = (event) => {
    event.preventDefault()
    const { name, start_date, day_one, time_zone, home_zone } = form
    task.run(() => onSave({ id: trip?.id, name, start_date, days, day_one: Math.min(day_one, days - 1), time_zone, home_zone }))
  }

  const dayOne = isValid && days > 1 && (
    <label>
      Day 1 is
      <select value={Math.min(form.day_one, days - 1)} onChange={(event) => change({ day_one: Number(event.target.value) })}>
        {Array.from({ length: Math.min(days, 7) }, (_, day) => (
          <option key={day} value={day}>{['the first day', 'the second day', 'the third day'][day] || `the ${day + 1}th day`}</option>
        ))}
      </select>
      {form.day_one > 0 && <span className="muted">The first day is called &quot;{getDayName({ day_one: form.day_one }, 0)}&quot;.</span>}
    </label>
  )

  return (
    <form className="planner-form" onSubmit={save}>
      <label>
        Name
        <input value={form.name} onChange={(event) => change({ name: event.target.value })} placeholder="Japan in spring" required maxLength={100} autoFocus={!trip} />
      </label>
      <div className="fields">
        <label>
          First day
          <input type="date" value={form.start_date || ''} onChange={(event) => change({ start_date: event.target.value || null })} />
        </label>
        {form.start_date ? (
          <label>
            Last day
            <input type="date" min={form.start_date} value={isValid ? addDays(form.start_date, days - 1) : ''} onChange={(event) => changeEnd(event.target.value)} />
          </label>
        ) : (
          <label>
            Number of days
            <input type="number" min={1} max={MAX_DAYS} value={form.days} onChange={(event) => change({ days: event.target.value })} required />
          </label>
        )}
      </div>
      {!form.start_date && <p className="muted">No dates yet? Leave the first day empty.</p>}
      {lost > 0 && <p className="muted">{lost} {lost === 1 ? 'thing goes' : 'things go'} back to Ideas, as their day disappears.</p>}

      {trip ? dayOne : dayOne && (
        <details>
          <summary>Advanced</summary>
          <div className="planner-form">{dayOne}</div>
        </details>
      )}

      <TaskMessage task={task} />
      <div className="planner-form-buttons">
        {trip && <ConfirmButton iconOnly label="Delete trip" icon={<Trash2 size={18} aria-hidden="true" />} onConfirm={() => task.run(onDelete)} />}
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button className="button primary" disabled={task.busy || !isValid}>{trip ? 'Save' : 'Create trip'}</button>
      </div>
    </form>
  )
}
