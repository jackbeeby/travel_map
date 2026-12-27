import { useEffect, useState } from 'react'
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { callApi } from './callApi.js'

// Passkeys in the browser. Both throw an error with a text that can be shown.
export async function signInWithPasskey() {
  const optionsJSON = await callApi('/api/auth/passkey/options', 'POST')
  await callApi('/api/auth/passkey', 'POST', await ask(() => startAuthentication({ optionsJSON })))
}

export async function addPasskey() {
  const optionsJSON = await callApi('/api/account/passkeys/options', 'POST')
  await callApi('/api/account/passkeys', 'POST', await ask(() => startRegistration({ optionsJSON })))
}

async function ask(work) {
  try {
    return await work()
  } catch (error) {
    if (error.name === 'InvalidStateError') throw new Error('This device already has a passkey for your account.')
    if (error.name === 'NotAllowedError') throw new Error('That was cancelled, or took too long.')
    throw new Error('This browser could not use a passkey.')
  }
}

// Only known in the browser, so false at first.
export function useHasPasskeys() {
  const [has, setHas] = useState(false)
  useEffect(() => setHas(browserSupportsWebAuthn()), [])
  return has
}
