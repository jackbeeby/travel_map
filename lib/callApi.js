// Asks our own server for something. Throws an error with a text that can be shown.
export async function callApi(url, method = 'GET', body) {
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

export async function readAnswer(response) {
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || 'The server could not do that. Try again.')
    error.isRefused = response.status < 500 // the request is wrong, not the server
    throw error
  }
  return data
}
