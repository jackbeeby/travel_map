import { CATEGORIES, getCategory } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'

// The second step of the import: check, adjust, and choose what to add.
export default function ImportPreview({ rows, skipped, onChangeRow, onChangeRows }) {
  const groups = [...new Set(rows.map((row) => row.group))]
  const duplicates = rows.filter((row) => row.duplicate).length
  const missing = rows.filter((row) => row.lat === null).length

  function setGroupCategory(group, category) {
    onChangeRows(rows.map((row) => (row.group === group ? { ...row, category: category || row.suggested } : row)))
  }

  return (
    <div className="panel-body">
      <p>
        Found {rows.length} {rows.length === 1 ? 'place' : 'places'}.
        {duplicates > 0 && ` ${duplicates} already on your map, so not ticked.`}
        {missing > 0 && ` ${missing} without a position: find them on Google first.`}
        {skipped > 0 && ` ${skipped} skipped because they are not places (routes, for example).`}
      </p>

      <details className="groups" open={groups.length > 1 && groups.length <= 12}>
        <summary>Set the category for many at once</summary>
        {groups.map((group) => (
          <label key={group}>
            <span>{group || 'No type'} <small>{rows.filter((row) => row.group === group).length}</small></span>
            <select defaultValue="" onChange={(event) => setGroupCategory(group, event.target.value)}>
              <option value="">Keep suggestions</option>
              <CategoryOptions />
            </select>
          </label>
        ))}
      </details>

      <ul className="import-rows">
        {rows.map((row) => (
          <li key={row.key} style={{ '--color': getCategory(row.category).color }}>
            <input
              type="checkbox"
              aria-label={`Include ${row.name}`}
              checked={row.include && row.lat !== null}
              disabled={row.lat === null}
              onChange={(event) => onChangeRow(row.key, { include: event.target.checked })}
            />
            <span className="import-icon"><CategoryIcon category={row.category} /></span>
            <div className="import-main">
              <input aria-label="Name" value={row.name} onChange={(event) => onChangeRow(row.key, { name: event.target.value })} />
              <span className="muted">{getStatus(row)}</span>
            </div>
            <select
              aria-label={`Category of ${row.name}`}
              value={row.category}
              onChange={(event) => onChangeRow(row.key, { category: event.target.value })}
            >
              <CategoryOptions />
            </select>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CategoryOptions() {
  return CATEGORIES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)
}

function getStatus(row) {
  if (row.notFound) return 'Google found nothing. Change the name and try again.'
  if (row.lat === null) return 'No position yet'
  if (row.duplicate) return 'Already on your map'
  return row.address || row.notes.split('\n')[0] || `${row.lat.toFixed(4)}, ${row.lng.toFixed(4)}`
}
