import { useCallback, useEffect, useRef, useState } from 'react'

const PAUSE = 600 // milliseconds without a change before it is saved
const RETRY = 3000 // milliseconds until the next try when the server is out of reach

// Saves edited places by themselves. Saves go one at a time and in order, so an
// old change can never land on top of a newer one.
// `state` is { id, status, error }, with the status saved, saving, retrying or
// refused.
export function useAutosave(save) {
  const [state, setState] = useState({ id: null, status: 'saved' })
  const waiting = useRef(new Map()) // id -> the changes that are not saved yet
  const isBusy = useRef(false)
  const timer = useRef(null)

  const saveNow = useCallback(async () => {
    clearTimeout(timer.current)
    if (isBusy.current) return // the loop below picks up what is new
    isBusy.current = true
    while (waiting.current.size > 0) {
      const [id, changes] = waiting.current.entries().next().value
      const report = (status, error) => setState({ id, status, error })
      const isNewest = () => waiting.current.get(id) === changes
      setState((current) => (current.id === id && current.status === 'retrying' ? current : { id, status: 'saving' }))
      try {
        await save({ id, ...changes })
        if (isNewest()) waiting.current.delete(id)
        report('saved')
      } catch (problem) {
        if (!problem.isRefused) {
          report('retrying', 'Not saved yet. Trying again…')
          timer.current = setTimeout(saveNow, RETRY)
          break
        }
        // Trying the same again would not help.
        if (isNewest()) waiting.current.delete(id)
        report('refused', `Not saved: ${problem.message}`)
      }
    }
    isBusy.current = false
  }, [save])

  // `changes` holds only the fields that are different.
  const saveSoon = useCallback((id, changes) => {
    waiting.current.set(id, { ...waiting.current.get(id), ...changes })
    setState({ id, status: 'saving' })
    clearTimeout(timer.current)
    timer.current = setTimeout(saveNow, PAUSE)
  }, [saveNow])

  // For a place that is being deleted.
  const forget = useCallback((id) => waiting.current.delete(id), [])
  const dismiss = useCallback(() => setState({ id: null, status: 'saved' }), [])

  // Do not wait when the page is closed or a phone switches apps.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && saveNow()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', saveNow)
    return () => {
      clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', saveNow)
    }
  }, [saveNow])

  return { state, saveSoon, saveNow, forget, dismiss }
}
