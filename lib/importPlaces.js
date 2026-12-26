// Turns a file, or pasted text, into rows for the import preview.
//
// Every row looks like a location, plus `group`: a label such as the FacilMap
// type, used to set the category of many rows at once. A row whose lat/lng is
// null still has to be looked up on Google.
import { CATEGORIES, guessCategory } from './categories.js'
import { isValidPosition, parseCoordinates } from './geo.js'

// Returns { rows, skipped }. `skipped` counts things that are not places, such
// as routes. Throws an Error with a readable message if the text makes no sense.
export function parseImport(input) {
  const text = String(input || '').replace(/^\uFEFF/, '').trim()
  if (!text) throw new Error('There is nothing to read yet.')

  let result
  if (/^[[{]/.test(text)) result = parseJson(text)
  else if (text.startsWith('<')) result = parseXml(text)
  else if (looksLikeCsv(text)) result = parseCsvPlaces(text)
  else result = parseLines(text)

  if (result.rows.length === 0) throw new Error('No places were found in there.')
  return result
}

// Accepts "https://facilmap.org/my-map#5/12/34" or just "my-map".
export function getFacilMapId(link) {
  const text = String(link || '').trim()
  const match = text.match(/^(?:https?:\/\/)?(?:www\.)?facilmap\.org\/([^/?#\s]+)/i)
  if (!match) return /^[^/?#\s:.]+$/.test(text) ? text : null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

function makeRow({ name, lat, lng, category, notes, address, sourceUrl, group, hint }) {
  const position = isValidPosition(lat, lng) ? { lat, lng } : { lat: null, lng: null }
  const noteText = String(notes || '').trim()
  const firstLink = noteText.match(/https?:\/\/[^\s)>\]"']+/)
  const known = CATEGORIES.find((c) => c.id === String(category || '').trim().toLowerCase())
  return {
    name: String(name || '').trim() || 'Untitled place',
    ...position,
    category: known ? known.id : guessCategory(`${category || ''} ${hint || ''}`),
    notes: noteText,
    address: String(address || '').trim(),
    source_url: /^https?:\/\//i.test(sourceUrl || '') ? sourceUrl.trim() : firstLink ? firstLink[0] : '',
    google_place_id: '',
    group: String(group || category || '').trim(),
  }
}

// --- JSON: GeoJSON (FacilMap, Google Takeout) or a plain list of places --------

function parseJson(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new Error(`This looks like JSON but is not valid: ${error.message}`)
  }
  if (Array.isArray(data?.features)) return parseGeoJson(data)

  const list = Array.isArray(data) ? data : data.locations || data.places
  if (!Array.isArray(list)) throw new Error('This JSON has no list of places in it.')
  const items = list.filter((item) => item && typeof item === 'object')
  return { rows: items.map(fromFields), skipped: list.length - items.length }
}

function parseGeoJson(data) {
  const types = data.facilmap?.types || {}
  const points = data.features.filter((feature) => feature?.geometry?.type === 'Point')
  const rows = points.map(({ geometry, properties }) => {
    const p = properties || {}
    const type = types[p.typeId]
    const [lng, lat] = geometry.coordinates
    const icon = p.icon ? p.icon.replaceAll('_', ' ') : ''
    return makeRow({
      name: p.name || p.title || p.Title || p.location?.name,
      // Google Takeout writes 0,0 when it does not know the position.
      ...(lat === 0 && lng === 0 ? {} : { lat, lng }),
      category: p.category,
      notes: p.data ? describeFields(p.data) : p.notes || p.description || p.Comment,
      address: p.address || p.location?.address,
      sourceUrl: p.source_url || p.url || p.google_maps_url,
      group: [type?.name, icon].filter(Boolean).join(' · '),
      hint: `${icon} ${type?.name || ''}`,
    })
  })
  return { rows, skipped: data.features.length - points.length }
}

// FacilMap stores custom fields as { Description: "...", Price: "..." }.
function describeFields(fields) {
  return Object.entries(fields)
    .filter(([, value]) => String(value ?? '').trim())
    .map(([name, value]) => (/^(description|notes?)$/i.test(name) ? value : `${name}: ${value}`))
    .join('\n')
}

// --- Spreadsheets --------------------------------------------------------------

// The column names we understand. Anything else is kept in the notes.
const COLUMNS = {
  name: ['name', 'title', 'place'],
  lat: ['lat', 'latitude'],
  lng: ['lng', 'lon', 'long', 'longitude'],
  position: ['position', 'coordinates', 'coords', 'location'],
  category: ['category', 'type', 'icon', 'tags'],
  notes: ['notes', 'note', 'description', 'comment', 'comments'],
  address: ['address'],
  sourceUrl: ['source_url', 'url', 'link', 'source'],
}

function findColumn(header) {
  const name = header.trim().toLowerCase()
  return Object.keys(COLUMNS).find((column) => COLUMNS[column].includes(name))
}

function fromFields(object) {
  const row = {}
  const notes = []
  for (const [header, value] of Object.entries(object)) {
    if (value == null || String(value).trim() === '') continue
    const column = findColumn(header)
    if (column === 'notes') notes.push(value)
    else if (!column || column in row) notes.push(`${header.trim()}: ${typeof value === 'object' ? JSON.stringify(value) : value}`)
    else row[column] = String(value)
  }
  let position = parseCoordinates(row.position) || parseCoordinates(row.sourceUrl) || {}
  if (row.lat && row.lng) position = { lat: Number(row.lat), lng: Number(row.lng) }
  return makeRow({ ...row, ...position, notes: notes.join('\n') })
}

function getDelimiter(firstLine) {
  return ['\t', ';', ','].find((delimiter) => firstLine.includes(delimiter)) || ','
}

// It is a spreadsheet if the first line contains a "name" and one other known column.
function looksLikeCsv(text) {
  const firstLine = text.split(/\r?\n/, 1)[0]
  const columns = parseCsv(firstLine, getDelimiter(firstLine))[0].map(findColumn)
  return columns.includes('name') && columns.filter(Boolean).length > 1
}

function parseCsvPlaces(text) {
  const [headers, ...lines] = parseCsv(text, getDelimiter(text.split(/\r?\n/, 1)[0]))
  const filled = lines.filter((cells) => cells.some((cell) => cell.trim()))
  const rows = filled.map((cells) => fromFields(Object.fromEntries(headers.map((h, i) => [h, cells[i]]))))
  return { rows, skipped: 0 }
}

// A small CSV reader that copes with quotes, and commas or new lines inside them.
function parseCsv(text, delimiter) {
  const rows = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (char === '"' && cell === '') quoted = true
    else if (char === delimiter || char === '\n') {
      rows.at(-1).push(cell)
      cell = ''
      if (char === '\n') rows.push([])
    } else if (char !== '\r') cell += char
  }
  rows.at(-1).push(cell)
  return rows
}

// --- GPX and KML (Google My Maps). Uses the browser's own XML reader. ----------

function parseXml(text) {
  const xml = new DOMParser().parseFromString(text, 'text/xml')
  if (xml.querySelector('parsererror')) throw new Error('This file is damaged, or is not GPX or KML.')
  // Reads a direct child, so a folder's name is not mixed up with a place's name.
  const read = (element, tag) =>
    [...(element?.children || [])].find((child) => child.localName === tag)?.textContent.trim() || ''

  const waypoints = [...xml.getElementsByTagNameNS('*', 'wpt')]
  const placemarks = [...xml.getElementsByTagNameNS('*', 'Placemark')]
  const points = placemarks.filter((place) => place.getElementsByTagNameNS('*', 'Point').length)

  const rows = [
    ...waypoints.map((point) =>
      makeRow({
        name: read(point, 'name'),
        lat: Number(point.getAttribute('lat')),
        lng: Number(point.getAttribute('lon')),
        notes: stripHtml(read(point, 'desc')),
        group: read(point, 'type') || read(point, 'sym'),
        hint: `${read(point, 'type')} ${read(point, 'sym')}`,
      }),
    ),
    ...points.map((place) => {
      const [lng, lat] = place.getElementsByTagNameNS('*', 'coordinates')[0].textContent.trim().split(',').map(Number)
      const folder = place.parentElement.localName === 'Folder' ? read(place.parentElement, 'name') : ''
      return makeRow({ name: read(place, 'name'), lat, lng, notes: stripHtml(read(place, 'description')), group: folder, hint: folder })
    }),
  ]
  const routes = ['trk', 'rte'].reduce((sum, tag) => sum + xml.getElementsByTagNameNS('*', tag).length, 0)
  return { rows, skipped: routes + placemarks.length - points.length }
}

function stripHtml(html) {
  return html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '')
}

// --- Plain text: one place per line, "Name | category | notes" -----------------

function parseLines(text) {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/^\s*[-*•]\s+/, '').trim()).filter(Boolean)
  const rows = lines.map((line) => {
    const [name, category, ...notes] = line.split('|').map((part) => part.trim())
    const position = parseCoordinates(name)
    return makeRow({ name, ...position, category, notes: notes.join(' | '), hint: name })
  })
  return { rows, skipped: 0 }
}
