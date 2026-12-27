'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Fingerprint, LogOut, Plus, Settings, Trash2 } from 'lucide-react'
import { callApi } from '../lib/callApi.js'
import { addPasskey, useHasPasskeys } from '../lib/usePasskey.js'
import { useTask } from '../lib/useTask.js'
import TaskMessage from './TaskMessage.js'

// Everything about you: how you appear, your maps, and how you sign in.
export default function AccountSettings({ user, maps, passkeys }) {
  return (
    <main className="page">
      <div className="page-content">
        <div className="page-top">
          <a className="icon-button" href="/" aria-label="Back to the map"><ArrowLeft size={20} /></a>
          <h1>Your account</h1>
        </div>
        <Maps maps={maps} />
        <Profile user={user} />
        <Passkeys passkeys={passkeys} />
        <SignOut email={user.email} />
      </div>
    </main>
  )
}

function Maps({ maps }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const choosing = useTask()
  const adding = useTask()

  const choose = (map) => choosing.run(async () => {
    await callApi('/api/account', 'PATCH', { main_map: map.slug })
    router.refresh()
  }, `${map.name} is now your main map.`)

  const add = (event) => {
    event.preventDefault()
    adding.run(async () => {
      await callApi('/api/maps', 'POST', { name })
      setName('')
      router.refresh()
    }, 'Your new map is ready.')
  }

  return (
    <section className="section">
      <h2>Your maps</h2>
      <p className="muted">
        Your main map opens when you sign in. To use another public map, open it and choose
        "Make this my main map" in its settings.
      </p>
      <ul className="rows">
        {maps.map((map) => (
          <li key={map.slug}>
            <span>
              <a href={`/${map.slug}`}>{map.name}</a>
              <br />
              <small className="muted">{map.is_public ? 'Public' : 'Private'}{map.is_mine ? '' : ', shared with you'}</small>
            </span>
            {map.is_main
              ? <span className="done">Main map</span>
              : <button className="button" disabled={choosing.busy} onClick={() => choose(map)}>Make main</button>}
            <a className="icon-button" href={`/${map.slug}/settings`} aria-label={`Settings of ${map.name}`}><Settings size={18} /></a>
          </li>
        ))}
      </ul>
      <TaskMessage task={choosing} />
      <form onSubmit={add}>
        <div className="input-row">
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name of a new map" aria-label="Name of a new map" required maxLength={60} />
          <button className="button" disabled={adding.busy}><Plus size={16} aria-hidden="true" /> Create</button>
        </div>
      </form>
      <TaskMessage task={adding} />
    </section>
  )
}

function Profile({ user }) {
  const [name, setName] = useState(user.name)
  const [initials, setInitials] = useState(user.initials)
  const task = useTask()

  const save = (event) => {
    event.preventDefault()
    task.run(async () => {
      const saved = await callApi('/api/account', 'PATCH', { name, initials })
      setName(saved.name)
      setInitials(saved.initials)
    }, 'Saved.')
  }

  return (
    <section className="section">
      <h2>How others see you</h2>
      <form onSubmit={save}>
        <label>
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={60} autoComplete="name" />
        </label>
        <label>
          Initials
          <input value={initials} onChange={(event) => setInitials(event.target.value)} maxLength={3} placeholder="Made from your name" />
        </label>
        <button className="button primary" disabled={task.busy}>Save</button>
      </form>
      <TaskMessage task={task} />
    </section>
  )
}

function Passkeys({ passkeys }) {
  const router = useRouter()
  const hasPasskeys = useHasPasskeys()
  const task = useTask()

  const remove = (id) => task.run(async () => {
    await callApi(`/api/account/passkeys/${encodeURIComponent(id)}`, 'DELETE')
    router.refresh()
  }, 'Removed here. You can delete it from your device as well.')

  const add = () => task.run(async () => {
    await addPasskey()
    router.refresh()
  }, 'Your passkey works from now on.')

  return (
    <section className="section">
      <h2>Passkeys</h2>
      <p className="muted">Sign in with Face ID, Touch ID or your device's lock. A code by email always works too.</p>
      {passkeys.length > 0 && (
        <ul className="rows">
          {passkeys.map((passkey) => (
            <li key={passkey.id}>
              <Fingerprint size={18} aria-hidden="true" />
              <span>Added {passkey.added}</span>
              <button className="icon-button" aria-label={`Remove the passkey added ${passkey.added}`} disabled={task.busy} onClick={() => remove(passkey.id)}>
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {hasPasskeys && <button className="button" disabled={task.busy} onClick={add}><Plus size={16} aria-hidden="true" /> Add a passkey</button>}
      <TaskMessage task={task} />
    </section>
  )
}

function SignOut({ email }) {
  const task = useTask()
  const signOut = () => task.run(async () => {
    await callApi('/api/auth/session', 'DELETE')
    window.location.assign('/')
  })
  return (
    <section className="section">
      <p className="muted">You are signed in as {email}.</p>
      <button className="button" disabled={task.busy} onClick={signOut}><LogOut size={16} aria-hidden="true" /> Sign out</button>
      <TaskMessage task={task} />
    </section>
  )
}
