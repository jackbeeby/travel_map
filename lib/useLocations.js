import { useCallback, useEffect, useRef, useState } from 'react'

async function callApi(url, method = 'GET', body) {
  const json = body && JSON.stringify(body)
  const response = await fetch(url, {
    method,
    // Lets a last edit finish while the page closes. Browsers allow 64 kB for this.
    keepalive: method === 'PATCH' && json.length < 16000,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: json,
  })
  return readAnswer(response)
}

async function readAnswer(response) {
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || 'The server could not do that. Try again.')
    error.isRefused = response.status < 500 // the request is wrong, not the server
    throw error
  }
  return data
}

// All saved locations, and the reels waiting for a place (`inbox`), kept up to date
// with the server and other devices.
export function useLocations() {
  const [locations, setLocations] = useState([])
  const [inbox, setInbox] = useState([])
  const [status, setStatus] = useState('loading') // loading | ready | error
  const latestRequest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latestRequest.current
    try {
      const [data, reels] = await Promise.all([callApi('/api/locations'), callApi('/api/media')])
      // Ignore an answer that a newer request has overtaken.
      if (request !== latestRequest.current) return
      setLocations(data)
      setInbox(reels)
      setStatus('ready')
    } catch {
      if (request === latestRequest.current) setStatus('error')
    }
  }, [])

  useEffect(() => {
    reload()
    const events = new EventSource('/api/live')
    events.onopen = reload // also runs after a lost connection comes back
    events.onmessage = reload
    // Phones freeze pages in the background, so catch up on return.
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      events.close()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reload])

  // Adds a location. With an id it updates that one, and only the given fields.
  const save = useCallback(async (location) => {
    // Show an edit at once, without waiting for the server.
    if (location.id) setLocations((all) => all.map((old) => (old.id === location.id ? { ...old, ...location } : old)))
    const saved = location.id
      ? await callApi(`/api/locations/${location.id}`, 'PATCH', location)
      : await callApi('/api/locations', 'POST', location)
    await reload()
    return saved
  }, [reload])

  const remove = useCallback(async (id) => {
    await callApi(`/api/locations/${id}`, 'DELETE')
    await reload()
  }, [reload])

  const addMany = useCallback(async (rows) => {
    const { added } = await callApi('/api/locations/batch', 'POST', { locations: rows })
    await reload()
    return added
  }, [reload])

  // Without a location, the file goes to the inbox.
  const uploadMedia = useCallback(async (file, locationId) => {
    const target = locationId ? `?location=${locationId}` : ''
    await readAnswer(await fetch(`/api/media${target}`, { method: 'POST', body: file }))
    await reload()
  }, [reload])

  const linkMedia = useCallback(async (id, locationId) => {
    await callApi(`/api/media/${id}/locations/${locationId}`, 'PUT')
    await reload()
  }, [reload])

  const unlinkMedia = useCallback(async (id, locationId) => {
    await callApi(`/api/media/${id}/locations/${locationId}`, 'DELETE')
    await reload()
  }, [reload])

  const removeMedia = useCallback(async (id) => {
    await callApi(`/api/media/${id}`, 'DELETE')
    await reload()
  }, [reload])

  const downloadMedia = useCallback(async (id) => {
    await callApi(`/api/media/${id}/download`, 'POST')
    await reload()
  }, [reload])

  return {
    locations, inbox, status, reload, save, remove, addMany, uploadMedia, linkMedia, unlinkMedia, removeMedia, downloadMedia,
  }
}
