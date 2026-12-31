'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Fingerprint, LogOut, Plus, Settings, Trash2 } from 'lucide-react'
import { callApi } from '../lib/callApi.js'
import { addPasskey, useHasPasskeys } from '../lib/usePasskey.js'
import { useTask } from '../lib/useTask.js'
import NewMap from './NewMap.js'
import TaskMessage from './TaskMessage.js'

// Everything about you: how you appear, your map, and how you sign in.
export default function AccountSettings({ user, maps, passkeys }) {
  return (
    <main className="page">
      <div className="page-content">
        <div className="page-top">
          <a className="icon-button" href="/" aria-label="Back to the map"><ArrowLeft size={20} /></a>
          <h1>Your account</h1>
        </div>
        <YourMap maps={maps} />
        <Profile user={user} />
        <Passkeys passkeys={passkeys} />
        <SignOut email={user.email} />
      </div>
    </main>
  )
}

// Everyone uses one map: their own, or one that is shared with them.
function YourMap({ maps }) {
  const router = useRouter()
  const task = useTask()
  const current = maps.find((map) => map.is_main)
  const others = maps.filter((map) => !map.is_main)
  const describe = (map) => (map.is_mine ? 'Your own map' : `Shared by ${map.owner_name || 'someone else'}`)

  const choose = (map) => task.run(async () => {
    await callApi('/api/account', 'PATCH', { main_map: map.slug })
    router.refresh()
  }, `You now use ${map.name}.`)

  return (
    <section className="section">
      <h2>Your map</h2>
      <ul className="rows">
        {current && (
          <li>
            <span><a href="/">{current.name}</a><br /><small className="muted">{describe(current)}</small></span>
            <a className="icon-button" href={`/${current.slug}/settings`} aria-label={`Settings of ${current.name}`}><Settings size={18} /></a>
          </li>
        )}
      </ul>
      {others.length > 0 && (
        <>
          <p className="muted">You can also use one of these instead. Nothing is lost when you switch.</p>
          <ul className="rows">
            {others.map((map) => (
              <li key={map.slug}>
                <span>{map.name}<br /><small className="muted">{describe(map)}</small></span>
                <button className="button" disabled={task.busy} onClick={() => choose(map)}>Switch</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <TaskMessage task={task} />
      {!maps.some((map) => map.is_mine) && (
        <details>
          <summary>Start a map of your own</summary>
          <NewMap />
        </details>
      )}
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
