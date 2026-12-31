// The liquid behind the pins. Every pin and bubble is a "blob". When the grouping
// changes, blobs flow from where they are to where they belong, pulled by springs.
// Positions are on the world picture at zoom 0, so blobs stay in place on the map
// while it moves. No drawing in here: see drawBlobs.js.
import { toPixels } from './camera.js'
import { getCategory } from './categories.js'
import { getBubbleSize, PIN, PIN_RISE } from './clusters.js'

const WHITE = [255, 255, 255]
const FADED = [203, 211, 213]

// A blob is on its way `from` one shape `to` the next. Its `item` is the pin or
// bubble it is (part of), `ids` the places it carries. Blobs of one `family` melt
// together. `ink` is how visible its icons are; those of `old` are fading away. `open`
// is 1 when a bubble shows all its icons, and 0 when it shows the top few.
export function regroup(blobs, items) {
  const blobOf = new Map()
  for (const blob of blobs) if (!blob.leaving) for (const id of blob.ids) blobOf.set(id, blob)

  const next = []
  const used = new Set()
  const passedOn = new Set() // each old bubble leaves its icons to one of its parts
  for (const item of items) {
    const to = getRestingShape(item)
    const idsBySource = new Map()
    for (const { id } of item.locations) {
      const source = blobOf.get(id)
      idsBySource.set(source, [...(idsBySource.get(source) || []), id])
    }
    let family = {}
    for (const [source, ids] of idsBySource) {
      if (!source) {
        // New places grow out of nothing, unless there is a bubble they join.
        if (idsBySource.size === 1) next.push(makeBlob({ item, ids, from: to, to, progress: 1, scale: 0, family }))
        continue
      }
      used.add(source)
      const isSame = source.item.key === item.key && ids.length === source.ids.length
      if (isSame && isSameShape(source.to, to)) {
        source.item = item
        next.push(source)
        family = join(next, source.family, family)
        continue
      }
      const blob = makeBlob({ item, ids, from: getShape(source), to, progress: 0, scale: source.scale, family: source.family })
      blob.lift = source.lift
      if (source.item.locations.length > 1 && !passedOn.has(source.item)) {
        passedOn.add(source.item)
        blob.old = source.item
        blob.oldInk = source.ink
        blob.oldOpen = source.open
      }
      next.push(blob)
      family = join(next, source.family, family)
    }
    // A new place that lands in an existing bubble simply counts as part of it.
    if (idsBySource.has(undefined) && idsBySource.size > 1) next.at(-1).ids.push(...idsBySource.get(undefined))
  }
  for (const blob of blobs) {
    if (used.has(blob)) continue
    blob.leaving = true
    next.push(blob)
  }
  return next
}

function makeBlob(values) {
  return {
    speed: 0, scaleSpeed: 0, lift: 0, liftSpeed: 0, open: 0, openSpeed: 0,
    leaving: false, ink: 0, old: null, oldInk: 0, oldOpen: 0, ...values,
  }
}

function join(blobs, a, b) {
  if (a !== b) for (const blob of blobs) if (blob.family === b) blob.family = a
  return a
}

// Moves everything on by `seconds`. Returns { blobs, moving }.
export function step(blobs, seconds, isLifted, isOpen = () => false) {
  let moving = false
  const time = Math.min(seconds, 1 / 30) // after a pause, carry on instead of jumping
  const spring = (blob, value, speed, target, stiffness, damping) => {
    if (blob[value] === target && blob[speed] === 0) return
    // Small steps keep the spring calm on slow screens.
    for (let i = 0; i < 4; i++) {
      blob[speed] += ((target - blob[value]) * stiffness - blob[speed] * damping) * (time / 4)
      blob[value] += blob[speed] * (time / 4)
    }
    if (Math.abs(target - blob[value]) < 0.002 && Math.abs(blob[speed]) < 0.02) {
      blob[value] = target
      blob[speed] = 0
    } else moving = true
  }

  for (const blob of blobs) {
    blob.ink = Math.min(blob.ink + time / 0.16, 1)
    blob.oldInk = Math.max(blob.oldInk - time / 0.09, 0)
    if (blob.ink < 1) moving = true
    spring(blob, 'progress', 'speed', 1, 210, 22)
    spring(blob, 'scale', 'scaleSpeed', blob.leaving ? 0 : 1, 320, 24)
    spring(blob, 'lift', 'liftSpeed', !blob.leaving && isLifted(blob.item) ? 1 : 0, 420, 26)
    // Only at rest: while its parts still flow together there is no bubble to open.
    spring(blob, 'open', 'openSpeed', !blob.leaving && blob.progress === 1 && isOpen(blob.item) ? 1 : 0, 300, 26)
  }
  return { blobs: settle(blobs.filter((blob) => !(blob.leaving && blob.scale <= 0.01))), moving }
}

// Once all the parts of a bubble have arrived, they become a single blob.
function settle(blobs) {
  const parts = new Map()
  for (const blob of blobs) if (!blob.leaving) parts.set(blob.item.key, [...(parts.get(blob.item.key) || []), blob])
  const done = new Set()
  for (const group of parts.values()) {
    if (group.some((blob) => blob.progress !== 1)) continue
    const [first, ...rest] = group
    first.from = first.to
    first.old = null
    first.family = {}
    if (rest.length === 0) continue
    first.ids = group.flatMap((blob) => blob.ids)
    rest.forEach((blob) => done.add(blob))
  }
  return done.size ? blobs.filter((blob) => !done.has(blob)) : blobs
}

// What an item looks like when it stands still. `round` is 0 for a pin with a
// tip, and 1 for a bubble.
function getRestingShape(item) {
  const { x, y } = toPixels(item, 0)
  if (item.locations.length > 1) {
    return { x, y, rise: 0, ...getBubbleSize(item.locations), round: 1, color: WHITE, category: null }
  }
  const { category, faded } = item.locations[0]
  return { x, y, rise: PIN_RISE, width: PIN, height: PIN, round: 0, color: faded ? FADED : toRgb(getCategory(category).color), category }
}

const isSameShape = (a, b) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height && a.category === b.category &&
  a.color.join() === b.color.join()

// What a blob looks like right now. Positions may overshoot; colours may not.
export function getShape(blob) {
  const shape = getFlowingShape(blob)
  if (blob.open === 0 || blob.item.locations.length === 1) return shape
  const { item, open } = blob
  item.closedSize ??= getBubbleSize(item.locations) // worked out once
  item.openSize ??= getBubbleSize(item.locations, true)
  return {
    ...shape,
    width: shape.width + (item.openSize.width - item.closedSize.width) * open,
    height: shape.height + (item.openSize.height - item.closedSize.height) * open,
  }
}

function getFlowingShape({ from, to, progress }) {
  if (progress === 1) return to
  const mix = (key) => from[key] + (to[key] - from[key]) * progress
  const part = Math.min(Math.max(progress, 0), 1)
  return {
    x: mix('x'),
    y: mix('y'),
    rise: mix('rise'),
    width: Math.max(mix('width'), 8),
    height: Math.max(mix('height'), 8),
    round: from.round + (to.round - from.round) * part,
    color: from.color.map((value, i) => Math.round(value + (to.color[i] - value) * part)),
    category: to.category || from.category,
  }
}

function toRgb(hex) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
}
