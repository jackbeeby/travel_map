// A canvas on the Google map with all pins and bubbles. Google calls draw() for
// every frame in which the map moves, so the pins never lag behind it. In between,
// the layer only runs while something is still flowing.
import { regroup, step } from '../lib/blobs.js'
import { toPixels } from '../lib/camera.js'
import { clusterLocations, getBubbleSize } from '../lib/clusters.js'
import { drawBlobs, place } from '../lib/drawBlobs.js'

export function createPinLayer(map, icons) {
  const overlay = new google.maps.OverlayView()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const font = getComputedStyle(document.body).fontFamily
  canvas.style.cssText = 'position:absolute;pointer-events:none'

  let blobs = []
  let view = null
  let level = null // the zoom, in half steps, that the pins are grouped for
  let isStale = true
  let options = { locations: [], soloId: null, liftedIds: new Set(), openIds: new Set() }
  let frame = 0
  let last = 0

  overlay.onAdd = () => overlay.getPanes().overlayLayer.append(canvas)
  overlay.onRemove = () => canvas.remove()
  overlay.draw = paint
  overlay.setMap(map)

  function readView() {
    const projection = overlay.getProjection()
    const { offsetWidth: width, offsetHeight: height } = map.getDiv()
    if (!projection || !width || !height) return false
    const middle = projection.fromContainerPixelToLatLng(new google.maps.Point(width / 2, height / 2))
    if (!middle) return false
    const corner = projection.fromLatLngToDivPixel(middle)
    const scale = projection.getWorldWidth() / 256
    const { x, y } = toPixels(middle.toJSON(), 0)
    view = { x: x - width / 2 / scale, y: y - height / 2 / scale, scale, width, height }

    const density = Math.min(window.devicePixelRatio || 1, 2)
    if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
      canvas.width = Math.round(width * density)
      canvas.height = Math.round(height * density)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }
    canvas.style.transform = `translate(${corner.x - width / 2}px, ${corner.y - height / 2}px)`
    ctx.setTransform(density, 0, 0, density, 0, 0)
    ctx.font = `700 13px ${font}` // changing the size of a canvas resets it
    return true
  }

  function paint() {
    if (!readView()) return
    const zoom = Math.log2(view.scale)
    // Half a level at a time, and a little stubborn so it cannot flicker.
    if (level === null || zoom >= level + 0.52 || zoom < level - 0.02) {
      level = Math.floor(zoom * 2 + 0.001) / 2
      isStale = true
    }
    if (isStale) {
      isStale = false
      blobs = regroup(blobs, clusterLocations(options.locations, level, options.soloId))
    }

    const now = performance.now()
    const seconds = last ? (now - last) / 1000 : 1 / 60
    last = now
    const isLifted = (item) => item.locations.some((l) => options.liftedIds.has(l.id))
    const isOpen = (item) => item.locations.some((l) => options.openIds.has(l.id))
    let result = step(blobs, seconds, isLifted, isOpen)
    if (calm.matches) for (let i = 0; i < 200 && result.moving; i++) result = step(result.blobs, 1 / 30, isLifted, isOpen)
    blobs = result.blobs

    ctx.clearRect(0, 0, view.width, view.height)
    drawBlobs(ctx, blobs, view, icons)

    cancelAnimationFrame(frame)
    if (result.moving) frame = requestAnimationFrame(paint)
    else last = 0
  }

  function refresh() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(paint)
  }

  return {
    update(next) {
      if (next.locations !== options.locations || next.soloId !== options.soloId) isStale = true
      options = next
      refresh()
    },
    refresh,
    // The pin or bubble at a point in the map, as { locations, x, y }. The last two are
    // the middle of its top, once it is open.
    find(x, y) {
      if (!view) return null
      let best = null
      for (const blob of blobs) {
        if (blob.leaving) continue
        const shape = place(blob, view)
        const isInside =
          Math.abs(x - shape.x) < shape.width / 2 + 3 && y > shape.y - shape.height / 2 - 3 && y < shape.y + Math.max(shape.height / 2, shape.rise) + 3
        const depth = shape.y + shape.rise + blob.lift * 1e5
        if (isInside && (!best || depth > best.depth)) {
          const { locations } = blob.item
          const height = locations.length > 1 ? getBubbleSize(locations, true).height * shape.scale : shape.height
          best = { depth, locations, x: shape.x, y: shape.y - height / 2 }
        }
      }
      return best
    },
    remove() {
      cancelAnimationFrame(frame)
      overlay.setMap(null)
    },
  }
}
