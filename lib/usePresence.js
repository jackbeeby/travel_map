import { useEffect, useState } from 'react'

// Keeps showing something for a moment after it is gone, so it can animate out.
// Returns [what to show, whether it is leaving].
export function usePresence(value, time = 220) {
  const [kept, setKept] = useState(value)
  if (value && value !== kept) setKept(value)

  useEffect(() => {
    if (value || !kept) return
    const timer = setTimeout(() => setKept(null), time)
    return () => clearTimeout(timer)
  }, [value, kept, time])

  return [value || kept, !value && Boolean(kept)]
}
