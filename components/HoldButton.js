import { useEffect, useRef, useState } from 'react'

const HOLD_TIME = 3000 // milliseconds

// A button that fills up while it is held down. Letting go on the button once it
// is full does the job. Letting go too early, or next to the button, does nothing.
// Also works by holding Space or Enter.
export default function HoldButton({ label, readyLabel, icon, onHeld }) {
  const [state, setState] = useState('idle') // idle, holding, ready or busy
  const [isOutside, setIsOutside] = useState(false)
  const startedAt = useRef(null) // null when it is not held
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  function start() {
    if (state === 'busy') return
    clearTimeout(timer.current)
    startedAt.current = performance.now()
    setIsOutside(false)
    setState('holding')
    timer.current = setTimeout(() => setState('ready'), HOLD_TIME)
  }

  async function letGo(isOnButton) {
    if (startedAt.current === null) return
    const isFull = performance.now() - startedAt.current >= HOLD_TIME
    startedAt.current = null
    clearTimeout(timer.current)
    if (isFull && isOnButton) {
      setState('busy')
      await onHeld()
    }
    setState('idle')
  }

  const isPressKey = (event) => event.key === ' ' || event.key === 'Enter'
  const text = state === 'ready' || state === 'busy' ? readyLabel : label

  return (
    <button
      type="button"
      className={`button hold ${state} ${isOutside ? 'outside' : ''}`}
      style={{ '--hold-time': `${HOLD_TIME}ms` }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return
        // Keeps telling us where the pointer is, also outside the button.
        event.currentTarget.setPointerCapture(event.pointerId)
        start()
      }}
      onPointerMove={(event) => startedAt.current !== null && setIsOutside(!isOver(event))}
      onPointerUp={(event) => letGo(isOver(event))}
      onPointerCancel={() => letGo(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') letGo(false)
        if (isPressKey(event) && !event.repeat) start()
      }}
      onKeyUp={(event) => isPressKey(event) && letGo(true)}
      onBlur={() => letGo(false)}
      onContextMenu={(event) => event.preventDefault()} // a long press on a phone
    >
      {icon} {text}
      {/* The same label in white on red, uncovered from left to right. */}
      <span className="hold-fill" aria-hidden="true">{icon} {text}</span>
    </button>
  )
}

function isOver({ currentTarget, clientX, clientY }) {
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect()
  return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
}
