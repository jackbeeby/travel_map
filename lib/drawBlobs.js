// Paints the pins and bubbles from blobs.js on a canvas.
import { getShape } from './blobs.js'
import { countCategories, getCell, TOP_KINDS } from './clusters.js'

const INK = [23, 38, 43]
const ICON = 18
const HEARTS = { mine: '#e0314b', theirs: '#9aa6aa' }
const HEART = 'M0 4.6C-6.4 .6-5.4-4.4-2.6-4.4-1.2-4.4-.4-3.6 0-2.8 .4-3.6 1.2-4.4 2.6-4.4 5.4-4.4 6.4 .6 0 4.6Z'

// `view` is { x, y, scale, width, height }: the world position in the top left
// corner, and pixels per world unit. `icons` has an image per category, in
// white and in colour.
export function drawBlobs(ctx, blobs, view, icons) {
  const families = new Map()
  for (const blob of blobs) {
    const shape = place(blob, view)
    if (!isVisible(shape, view)) continue
    families.set(blob.family, [...(families.get(blob.family) || []), { blob, shape }])
  }
  // Southern pins in front, and the chosen one in front of everything.
  const depth = (family) => Math.max(...family.map(({ blob, shape }) => shape.y + shape.rise + blob.lift * 1e5))
  const ordered = [...families.values()].map((family) => [depth(family), family]).sort((a, b) => a[0] - b[0])
  for (const [, family] of ordered) drawFamily(ctx, family, icons)
}

// Where a blob is on the screen, with its size.
export function place(blob, view) {
  const shape = getShape(blob)
  const scale = Math.max(blob.scale, 0) * (1 + blob.lift * (shape.round < 0.5 ? 0.25 : 0.08))
  const rise = shape.rise * scale
  return {
    ...shape,
    rise,
    scale,
    x: (shape.x - view.x) * view.scale,
    y: (shape.y - view.y) * view.scale - rise,
    width: shape.width * scale,
    height: shape.height * scale,
  }
}

function isVisible({ x, y, width, height }, view) {
  return x + width > -40 && y + height > -40 && x - width < view.width + 40 && y - height < view.height + 60
}

function drawFamily(ctx, family, icons) {
  const necks = family.length > 1 ? getNecks(family) : []
  // The biggest on top, so that pins slip under a bubble, and out from under it.
  family.sort((a, b) => a.blob.ids.length - b.blob.ids.length)
  const outline = new Path2D()
  for (const { shape } of family) addShape(outline, shape, 0)
  for (const { path } of necks) outline.addPath(path)

  // Two soft layers look like a shadow, and are much faster than a real one.
  ctx.save()
  ctx.translate(0, 2)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgb(0 0 0 / 7%)'
  ctx.lineWidth = 6
  ctx.stroke(outline)
  ctx.strokeStyle = 'rgb(0 0 0 / 11%)'
  ctx.lineWidth = 2.5
  ctx.stroke(outline)
  ctx.restore()

  for (const { path, a, b } of necks) {
    const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
    gradient.addColorStop(0.15, toCss(a.color))
    gradient.addColorStop(0.85, toCss(b.color))
    ctx.fillStyle = gradient
    ctx.fill(path)
  }
  for (const { blob, shape } of family) {
    const path = new Path2D()
    addShape(path, shape, 0)
    const isPin = shape.round < 0.5
    // Pins at rest have a white edge. Liquid ones do not, or it would cut the neck.
    const edge = (1 - shape.round) * (blob.progress === 1 ? 1 : clamp((blob.progress - 0.75) * 4))
    if (edge > 0.02) {
      ctx.strokeStyle = `rgb(255 255 255 / ${edge})`
      ctx.lineWidth = 3.5
      ctx.stroke(path)
    } else if (!isPin && blob.lift > 0.02) {
      ctx.strokeStyle = `rgb(${INK.join(' ')} / ${clamp(blob.lift)})`
      ctx.lineWidth = 4.5
      ctx.stroke(path)
    }
    // Over the inner half of the edge, which also hides where the tip begins.
    ctx.fillStyle = toCss(isPin ? mixColor(shape.color, INK, blob.lift) : shape.color)
    ctx.fill(path)
    if (shape.category) {
      const size = ICON * shape.scale
      drawImage(ctx, icons[shape.category]?.white, shape.x, shape.y, size, clamp(1 - shape.round * 2))
    }
    if (isPin && !blob.item.locations[0].faded) drawHeart(ctx, blob.item.locations[0].heart, shape, edge)
  }

  // The icons in a bubble, once, in its biggest part.
  const drawn = new Set()
  for (const { blob, shape } of [...family].reverse()) {
    const { item } = blob
    if (blob.old) drawKinds(ctx, blob.old, shape, blob.oldInk, blob.oldOpen, icons)
    if (item.locations.length === 1 || drawn.has(item.key)) continue
    drawn.add(item.key)
    drawKinds(ctx, item, shape, blob.ink, blob.open, icons)
  }
}

// Small, on the corner of a pin: red for your own, grey for only someone else's.
function drawHeart(ctx, heart, { x, y, width, height, scale }, alpha) {
  if (!heart || alpha <= 0.02) return
  ctx.save()
  ctx.translate(x + width * 0.42, y - height * 0.42)
  ctx.scale(scale, scale)
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.arc(0, 0, 8.5, 0, 2 * Math.PI)
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = 'rgb(0 0 0 / 18%)'
  ctx.lineWidth = 1
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = HEARTS[heart]
  ctx.fill(new Path2D(HEART))
  ctx.restore()
}

// The icons of the most common kinds of places in a bubble, and "+5" for the others.
// Those come out of the number while the bubble opens.
function drawKinds(ctx, item, shape, ink, open, icons) {
  // A bubble is only pale when everything in it is.
  const alpha = item.locations.every((location) => location.faded) ? ink * 0.35 : ink
  if (alpha <= 0.01) return
  item.kinds ??= countCategories(item.locations) // worked out once
  const { kinds } = item
  const hidden = Math.max(kinds.length - TOP_KINDS, 0)
  const closedCount = Math.min(kinds.length, TOP_KINDS + 1)
  ctx.save()
  ctx.translate(shape.x, shape.y)
  // They swell a little while they appear.
  const scale = shape.scale * (0.8 + 0.2 * clamp(alpha))
  ctx.scale(scale, scale)
  ctx.globalAlpha = clamp(alpha)
  kinds.forEach(({ id }, index) => {
    const start = getCell(Math.min(index, TOP_KINDS), closedCount)
    const end = getCell(index, kinds.length)
    const x = start.x + (end.x - start.x) * open
    const y = start.y + (end.y - start.y) * open
    drawImage(ctx, icons[id]?.color, x, y, ICON, clamp(alpha) * (index < TOP_KINDS ? 1 : clamp(open)))
  })
  if (hidden > 0 && open < 0.5) {
    const { x, y } = getCell(TOP_KINDS, closedCount)
    ctx.globalAlpha = clamp(alpha) * clamp(1 - open * 2)
    ctx.fillStyle = toCss(INK)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`+${hidden}`, x, y + 1)
  }
  ctx.restore()
}

function drawImage(ctx, image, x, y, size, alpha) {
  if (!image || alpha <= 0.01) return
  const before = ctx.globalAlpha
  ctx.globalAlpha = alpha
  ctx.drawImage(image, x - size / 2, y - size / 2, size, size)
  ctx.globalAlpha = before
}

function addShape(path, { x, y, width, height, rise, round, scale }) {
  path.roundRect(x - width / 2, y - height / 2, width, height, Math.min(width, height, 44 * scale) / 2)
  // The tip of a pin, which shrinks away when it turns into a bubble.
  const tip = (1 - round) * rise
  const radius = Math.min(width, height) / 2
  if (tip <= radius) return
  const side = Math.acos(radius / tip)
  const dx = Math.sin(side) * radius
  const dy = Math.cos(side) * radius
  // Clockwise like the round part, or their overlap would become a hole.
  path.moveTo(x + dx, y + dy)
  path.quadraticCurveTo(x + dx * 0.12, y + tip, x, y + tip)
  path.quadraticCurveTo(x - dx * 0.12, y + tip, x - dx, y + dy)
  path.closePath()
}

// The liquid bridges between blobs that are close enough.
function getNecks(family) {
  const necks = []
  for (let i = 0; i < family.length; i++) {
    for (let j = i + 1; j < family.length; j++) {
      const a = family[i].shape
      const b = family[j].shape
      const path = getNeck(toCircle(a, b), toCircle(b, a))
      if (path) necks.push({ path, a, b })
    }
  }
  return necks
}

// The circle inside a wide bubble that is nearest to the other one.
function toCircle({ x, y, width, height }, other) {
  const radius = Math.min(width, height) / 2
  const limit = (value, max) => Math.min(Math.max(value, -max), max)
  return { x: x + limit(other.x - x, width / 2 - radius), y: y + limit(other.y - y, height / 2 - radius), radius }
}

// The classic "metaball" shape: two curves that hug both circles, and get
// thinner until they break.
function getNeck(a, b) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y)
  const reach = (a.radius + b.radius) * 1.75
  if (distance >= reach || distance <= Math.abs(a.radius - b.radius) + 0.5) return null

  const isTouching = distance < a.radius + b.radius
  const overlapA = isTouching ? Math.acos((a.radius ** 2 + distance ** 2 - b.radius ** 2) / (2 * a.radius * distance)) : 0
  const overlapB = isTouching ? Math.acos((b.radius ** 2 + distance ** 2 - a.radius ** 2) / (2 * b.radius * distance)) : 0
  const direction = Math.atan2(b.y - a.y, b.x - a.x)
  const spread = Math.acos((a.radius - b.radius) / distance)
  const grip = 0.55 * (1 - (distance / reach) ** 3)
  if (grip < 0.1) return null // breaks before it becomes a thread
  const angleA = overlapA + (spread - overlapA) * grip
  const angleB = Math.PI - overlapB - (Math.PI - overlapB - spread) * grip

  const point = (circle, angle, length = circle.radius) => ({ x: circle.x + Math.cos(angle) * length, y: circle.y + Math.sin(angle) * length })
  const p1 = point(a, direction + angleA)
  const p2 = point(b, direction + angleB)
  const p3 = point(b, direction - angleB)
  const p4 = point(a, direction - angleA)
  const total = a.radius + b.radius
  const bend = Math.min(grip * 2.4, Math.hypot(p1.x - p2.x, p1.y - p2.y) / total) * Math.min(1, (distance * 2) / total)
  const handle = (from, angle, radius) => point({ ...from, radius: 0 }, angle, radius * bend)
  const h1 = handle(p1, direction + angleA - Math.PI / 2, a.radius)
  const h2 = handle(p2, direction + angleB + Math.PI / 2, b.radius)
  const h3 = handle(p3, direction - angleB - Math.PI / 2, b.radius)
  const h4 = handle(p4, direction - angleA + Math.PI / 2, a.radius)

  const path = new Path2D()
  path.moveTo(p1.x, p1.y)
  path.bezierCurveTo(h1.x, h1.y, h2.x, h2.y, p2.x, p2.y)
  path.lineTo(p3.x, p3.y)
  path.bezierCurveTo(h3.x, h3.y, h4.x, h4.y, p4.x, p4.y)
  path.closePath()
  return path
}

const clamp = (value) => Math.min(Math.max(value, 0), 1)
const mixColor = (a, b, share) => a.map((value, i) => Math.round(value + (b[i] - value) * clamp(share)))
const toCss = (color) => `rgb(${color.join(' ')})`
