import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { countFilters, NO_FILTERS } from '../lib/filters.js'

// The button before the categories, with everything else you can filter on. For members.
export default function FilterBox({ people, me, filters, onChange }) {
  const box = useRef(null)
  const [open, setOpen] = useState(false)
  const active = countFilters(filters)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event) => !box.current?.contains(event.target) && setOpen(false)
    const onKeyDown = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const toggle = (group, id) => {
    const chosen = filters[group]
    onChange({ ...filters, [group]: chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id] })
  }
  const members = people.map(({ id, name }) => ({ id, label: id === me ? `${name} (you)` : name }))
  const groups = [
    { id: 'favourites', title: 'Favourites of', options: [{ id: 'anyone', label: 'Anyone' }, ...members] },
    { id: 'addedBy', title: 'Added by', options: members },
    { id: 'fade', title: 'Planning status', options: [{ id: 'planned', label: 'Already planned' }, { id: 'visited', label: 'Already visited' }] },
  ]

  return (
    <div className="filter-box" ref={box}>
      <button className="chip" aria-expanded={open} aria-pressed={active > 0} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={16} aria-hidden="true" /> Filters {active > 0 && <small>{active}</small>}
      </button>
      {open && (
        <div className="filter-menu">
          {groups.map((group) => (
            <fieldset key={group.id}>
              <legend>{group.title}</legend>
              {group.options.map(({ id, label }) => (
                <label key={id}>
                  <input type="checkbox" checked={filters[group.id].includes(id)} onChange={() => toggle(group.id, id)} /> {label}
                </label>
              ))}
            </fieldset>
          ))}
          {active > 0 && <button className="link-button" onClick={() => onChange(NO_FILTERS)}>Clear filters</button>}
        </div>
      )}
    </div>
  )
}
