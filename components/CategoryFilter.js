import { CATEGORIES } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'

// The row of icons under the search bar. Only shows categories that are in use.
// `children` go before it, and stay in sight when the row scrolls.
export default function CategoryFilter({ locations, active, onChange, children }) {
  const isUsed = (id) => active.includes(id) || locations.some((location) => location.category === id)
  const used = CATEGORIES.filter((category) => isUsed(category.id))
  if (used.length === 0) return null

  const toggle = (id) => onChange(active.includes(id) ? active.filter((other) => other !== id) : [...active, id])

  return (
    <div className="filter-row">
      {children}
      <nav className="category-bar" aria-label="Filter by category">
        <button className="chip" aria-pressed={active.length === 0} onClick={() => onChange([])}>
          All
        </button>
        {used.map(({ id, label, color }) => (
          <button key={id} className="chip" style={{ '--color': color }} aria-pressed={active.includes(id)} onClick={() => toggle(id)}>
            <CategoryIcon category={id} size={17} /> {label}
          </button>
        ))}
      </nav>
    </div>
  )
}
