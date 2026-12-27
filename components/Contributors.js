import { useCallback, useEffect, useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { callApi } from '../lib/callApi.js'
import { useTask } from '../lib/useTask.js'
import HoldButton from './HoldButton.js'
import Initials from './Initials.js'
import TaskMessage from './TaskMessage.js'

const formatTime = (time) => new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

// Who added which places, to delete many of them at once. Visitors come first.
export default function Contributors({ base }) {
  const [places, setPlaces] = useState(null) // null while loading
  const [chosen, setChosen] = useState(new Set())
  const loading = useTask()
  const deleting = useTask()

  const load = useCallback(async () => setPlaces(await callApi(`${base}/locations`)), [base])
  useEffect(() => {
    loading.run(load)
    // Only when the map is another one.
  }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  const people = useMemo(() => groupByPerson(places || []), [places])
  const unknown = (places || []).filter((place) => !place.added_by).length

  function toggle(ids, isOn) {
    const next = new Set(chosen)
    for (const id of ids) isOn ? next.add(id) : next.delete(id)
    setChosen(next)
  }

  const deleteChosen = () => deleting.run(async () => {
    await callApi(`${base}/locations`, 'DELETE', { ids: [...chosen] })
    setChosen(new Set())
    await load()
  }, 'Deleted.')

  return (
    <section className="section">
      <h2>Who added what</h2>
      <p className="muted">
        Visitors without an account are recognised by a cookie in their browser. Someone who
        clears it, or uses another browser, counts as a new guest.
      </p>
      {places && people.length === 0 && <p>Nobody added anything since there are accounts.</p>}
      <ul className="people">
        {people.map(({ person, places: theirs }) => (
          <li key={person.key}>
            <label>
              <input
                type="checkbox"
                checked={theirs.every((place) => chosen.has(place.id))}
                onChange={(event) => toggle(theirs.map((place) => place.id), event.target.checked)}
              />
              <Initials person={person} />
              <span>
                {person.name}
                <span className="muted">{theirs.length === 1 ? '1 place' : `${theirs.length} places`}, last {formatTime(theirs[0].created_at)}</span>
              </span>
            </label>
            <details>
              <summary>Show them</summary>
              <ul>
                {theirs.map((place) => (
                  <li key={place.id}>
                    <label>
                      <input type="checkbox" checked={chosen.has(place.id)} onChange={(event) => toggle([place.id], event.target.checked)} />
                      <span>{place.name}<span className="muted">{formatTime(place.created_at)}</span></span>
                    </label>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
      {unknown > 0 && <p className="muted">{unknown === 1 ? '1 place is' : `${unknown} places are`} from before there were accounts. Those can only be deleted on the map.</p>}
      {chosen.size > 0 && (
        <>
          <p>{chosen.size === 1 ? '1 place' : `${chosen.size} places`} chosen, with their photos. This cannot be undone.</p>
          <HoldButton label="Hold to delete" readyLabel="Let go to delete" icon={<Trash2 size={16} aria-hidden="true" />} onHeld={deleteChosen} />
        </>
      )}
      <TaskMessage task={loading} />
      <TaskMessage task={deleting} />
    </section>
  )
}

// The places are newest first, and stay so within each person.
function groupByPerson(places) {
  const people = new Map()
  for (const place of places) {
    if (!place.added_by) continue
    const { key } = place.added_by
    if (!people.has(key)) people.set(key, { person: place.added_by, places: [] })
    people.get(key).places.push(place)
  }
  const isGuest = ({ person }) => person.key.startsWith('guest-')
  return [...people.values()].sort((a, b) => isGuest(b) - isGuest(a))
}
