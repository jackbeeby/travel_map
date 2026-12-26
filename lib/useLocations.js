import { useCallback, useEffect, useRef, useState } from 'react'

async function callApi(url, method = 'GET', body) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || 'The server could not do that. Try again.')
  return data
}

// All saved locations, kept up to date with the server and other devices.
export function useLocations() {
  const [locations, setLocations] = useState([])
  const [status, setStatus] = useState('loading') // loading | ready | error
  const latestRequest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latestRequest.current
    try {
      const data = await callApi('/api/locations')
      // Ignore an answer that a newer request has overtaken.
      if (request !== latestRequest.current) return
      setLocations(data)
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

  // Adds the location, or updates it when it already has an id.
  const save = useCallback(async (location) => {
    const saved = location.id
      ? await callApi(`/api/locations/${location.id}`, 'PUT', location)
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

  return { locations, status, reload, save, remove, addMany }
}
