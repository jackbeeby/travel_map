import { useCallback, useEffect, useRef, useState } from 'react'
import { callApi, readAnswer } from './callApi.js'

// All locations on a map (`base` is its address in the API), and the reels waiting for a place (`inbox`), kept up to date
// with the server and other devices.
export function useLocations(base) {
  const [locations, setLocations] = useState([])
  const [inbox, setInbox] = useState([])
  const [status, setStatus] = useState('loading') // loading | ready | error
  const latestRequest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latestRequest.current
    try {
      const [data, reels] = await Promise.all([callApi(`${base}/locations`), callApi(`${base}/media`)])
      // Ignore an answer that a newer request has overtaken.
      if (request !== latestRequest.current) return
      setLocations(data)
      setInbox(reels)
      setStatus('ready')
    } catch {
      if (request === latestRequest.current) setStatus('error')
    }
  }, [base])

  useEffect(() => {
    reload()
    const events = new EventSource(`${base}/live`)
    events.onopen = reload // also runs after a lost connection comes back
    events.onmessage = reload
    // Phones freeze pages in the background, so catch up on return.
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      events.close()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [base, reload])

  // Adds a location. With an id it updates that one, and only the given fields.
  const save = useCallback(async (location) => {
    // Show an edit at once, without waiting for the server.
    if (location.id) setLocations((all) => all.map((old) => (old.id === location.id ? { ...old, ...location } : old)))
    const saved = location.id
      ? await callApi(`${base}/locations/${location.id}`, 'PATCH', location)
      : await callApi(`${base}/locations`, 'POST', location)
    await reload()
    return saved
  }, [base, reload])

  const remove = useCallback(async (id) => {
    await callApi(`${base}/locations/${id}`, 'DELETE')
    await reload()
  }, [base, reload])

  const addMany = useCallback(async (rows) => {
    const { added } = await callApi(`${base}/locations/batch`, 'POST', { locations: rows })
    await reload()
    return added
  }, [base, reload])

  // Without a location, the file goes to the inbox.
  const uploadMedia = useCallback(async (file, locationId) => {
    const target = locationId ? `?location=${locationId}` : ''
    await readAnswer(await fetch(`${base}/media${target}`, { method: 'POST', body: file }))
    await reload()
  }, [base, reload])

  const linkMedia = useCallback(async (id, locationId) => {
    await callApi(`${base}/media/${id}/locations/${locationId}`, 'PUT')
    await reload()
  }, [base, reload])

  const unlinkMedia = useCallback(async (id, locationId) => {
    await callApi(`${base}/media/${id}/locations/${locationId}`, 'DELETE')
    await reload()
  }, [base, reload])

  const removeMedia = useCallback(async (id) => {
    await callApi(`${base}/media/${id}`, 'DELETE')
    await reload()
  }, [base, reload])

  const downloadMedia = useCallback(async (id) => {
    await callApi(`${base}/media/${id}/download`, 'POST')
    await reload()
  }, [base, reload])

  return {
    locations, inbox, status, reload, save, remove, addMany, uploadMedia, linkMedia, unlinkMedia, removeMedia, downloadMedia,
  }
}
