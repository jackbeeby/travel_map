import { useEffect, useState } from 'react'

const WAIT = 5000 // milliseconds until it goes back by itself
const DOUBLE_CLICK = 400

// A button that asks "are you sure" in its own place before it does something for good.
// With `iconOnly` the label is only a tooltip. Pressing anything else, Escape, or waiting takes the question back.
export default function ConfirmButton({ label, iconOnly = false, question = iconOnly ? 'Delete?' : 'Are you sure?', icon, className = '', onConfirm }) {
  const [askedAt, setAskedAt] = useState(null) // null when it is not asking
  const [busy, setBusy] = useState(false)
  const isAsking = askedAt !== null

  useEffect(() => {
    if (!isAsking || busy) return
    const timer = setTimeout(() => setAskedAt(null), WAIT)
    return () => clearTimeout(timer)
  }, [isAsking, busy])

  async function handleClick() {
    if (!isAsking) return setAskedAt(performance.now())
    if (performance.now() - askedAt < DOUBLE_CLICK) return // a double click is not an answer
    setBusy(true)
    await onConfirm()
    setBusy(false)
    setAskedAt(null)
  }

  return (
    <button
      type="button"
      className={`button confirm ${isAsking ? 'asking' : iconOnly ? 'icon-only' : ''} ${className}`}
      aria-label={iconOnly && !isAsking ? label : undefined}
      title={iconOnly && !isAsking ? label : undefined}
      disabled={busy}
      onClick={handleClick}
      onBlur={() => !busy && setAskedAt(null)}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isAsking) return
        event.preventDefault() // or the window around it would close
        setAskedAt(null)
      }}
    >
      {icon} {(isAsking || !iconOnly) && <span aria-live="polite">{isAsking ? question : label}</span>}
    </button>
  )
}
