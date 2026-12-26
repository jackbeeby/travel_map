import { CATEGORIES } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'

// The row of icons under the search bar. Only shows categories that are in use.
export default function CategoryFilter({ locations, active, onChange }) {
  const count = (id) => locations.filter((location) => location.category === id).length
  const used = CATEGORIES.filter((category) => count(category.id) > 0 || active.includes(category.id))
  if (used.length === 0) return null

  const toggle = (id) => onChange(active.includes(id) ? active.filter((other) => other !== id) : [...active, id])

  return (
    <nav className="category-bar" aria-label="Filter by category">
      <button className="chip" aria-pressed={active.length === 0} onClick={() => onChange([])}>
        All <small>{locations.length}</small>
      </button>
      {used.map(({ id, label, color }) => (
        <button key={id} className="chip" style={{ '--color': color }} aria-pressed={active.includes(id)} onClick={() => toggle(id)}>
          <CategoryIcon category={id} size={17} /> {label} <small>{count(id)}</small>
        </button>
      ))}
    </nav>
  )
}
