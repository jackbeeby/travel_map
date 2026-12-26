import { useEffect, useRef } from 'react'

// A window on top of everything. `leaving` plays its closing animation.
export default function Dialog({ className = '', label, leaving, onClose, children, ...rest }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  return (
    <dialog
      ref={dialog}
      className={`dialog ${className} ${leaving ? 'leaving' : ''}`}
      aria-label={label}
      onClose={onClose}
      onCancel={(event) => {
        if (event.target !== dialog.current) return // the file picker was cancelled
        event.preventDefault() // closes after its animation
        onClose()
      }}
      {...rest}
    >
      {children}
    </dialog>
  )
}
