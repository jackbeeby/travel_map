import { useCallback, useEffect, useRef, useState } from 'react'

const START = 6 // pixels to move before it counts as dragging, and not as a click
const EDGE = 56 // this close to the edge of something that scrolls, it scrolls along

// Dragging things onto the days of a trip, with a mouse or a finger. The browser's own
// drag and drop does not work with fingers.
//
// `startDrag(event, payload)` goes on onPointerDown; `payload.label` is shown while it moves.
// A day is an element with data-drop-day (its number, or empty for ideas) around elements
// with data-item.
//
// Returns { drag, startDrag }. `drag` is null, or { payload, over: { day, index } or null }.
export function useDrag(onDrop) {
  const [drag, setDrag] = useState(null)
  const drop = useRef(onDrop)
  const cancel = useRef(() => {})
  useEffect(() => {
    drop.current = onDrop
  })
  useEffect(() => () => cancel.current(), [])

  const startDrag = useCallback((event, payload) => {
    if (event.button !== 0 || !event.isPrimary) return
    cancel.current()
    const { pointerId, clientX, clientY } = event
    const point = { x: clientX, y: clientY }
    let ghost = null
    let over = null
    let frame = 0

    function begin() {
      ghost = document.createElement('div')
      ghost.className = 'drag-ghost'
      ghost.textContent = payload.label
      document.body.append(ghost)
      document.body.classList.add('dragging')
      setDrag({ payload, over })
      frame = requestAnimationFrame(scrollAlong)
    }

    function aim() {
      ghost.style.transform = `translate(${point.x + 12}px, ${point.y + 12}px)`
      const next = findDay(point, payload)
      if (next?.day === over?.day && next?.index === over?.index && Boolean(next) === Boolean(over)) return
      over = next
      setDrag({ payload, over })
    }

    function scrollAlong() {
      for (const box of document.querySelectorAll('[data-drag-scroll]')) {
        const { left, right, top, bottom } = box.getBoundingClientRect()
        if (point.x < left || point.x > right || point.y < top || point.y > bottom) continue
        box.scrollBy(getPush(point.x, left, right), getPush(point.y, top, bottom))
        aim()
      }
      frame = requestAnimationFrame(scrollAlong)
    }

    function handleMove(moved) {
      if (moved.pointerId !== pointerId) return
      point.x = moved.clientX
      point.y = moved.clientY
      if (!ghost && Math.hypot(point.x - clientX, point.y - clientY) >= START) begin()
      if (ghost) aim()
    }

    function handleEnd(ended) {
      if (ended.pointerId !== pointerId) return
      const target = ended.type === 'pointerup' && ghost ? over : null
      // Letting go also counts as a click on what is there.
      if (ghost) {
        const stop = (click) => click.stopPropagation()
        window.addEventListener('click', stop, true)
        setTimeout(() => window.removeEventListener('click', stop, true))
      }
      finish()
      if (target) drop.current(payload, target)
    }

    const handleKey = (key) => key.key === 'Escape' && finish()

    function finish() {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleEnd)
      window.removeEventListener('pointercancel', handleEnd)
      window.removeEventListener('keydown', handleKey)
      cancel.current = () => {}
      if (!ghost) return
      ghost.remove()
      ghost = null
      document.body.classList.remove('dragging')
      setDrag(null)
    }

    cancel.current = finish
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleEnd)
    window.addEventListener('pointercancel', handleEnd)
    window.addEventListener('keydown', handleKey)
  }, [])

  return { drag, startDrag }
}

function findDay({ x, y }, payload) {
  const element = document.elementFromPoint(x, y)?.closest('[data-drop-day]')
  if (!element) return null
  const { dropDay } = element.dataset
  const day = dropDay === '' ? null : Number(dropDay)
  const others = [...element.querySelectorAll('[data-item]')].filter((item) => item.dataset.item !== String(payload.itemId))
  const index = others.filter((item) => {
    const { top, height } = item.getBoundingClientRect()
    return y > top + height / 2
  }).length
  return { day, index }
}

function getPush(value, start, end) {
  if (end - start < EDGE * 3) return 0
  if (value < start + EDGE) return -(start + EDGE - value) / 5
  if (value > end - EDGE) return (value - (end - EDGE)) / 5
  return 0
}
