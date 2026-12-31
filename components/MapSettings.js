'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Copy, Trash2, Upload, UserPlus } from 'lucide-react'
import { callApi } from '../lib/callApi.js'
import { useTask } from '../lib/useTask.js'
import Contributors from './Contributors.js'
import TaskMessage from './TaskMessage.js'

// Everything about one map. What you see depends on `role` (owner, member or visitor).
// `members` is only there for the owner. `site` is such as https://maps.example.com.
export default function MapSettings({ map, role, canEdit, isSignedIn, isMain, members, site }) {
  return (
    <main className="page">
      <div className="page-content">
        <div className="page-top">
          <a className="icon-button" href={isMain ? '/' : `/${map.slug}`} aria-label="Back to the map"><ArrowLeft size={20} /></a>
          <h1>{map.name}</h1>
        </div>
        <You map={map} role={role} isSignedIn={isSignedIn} isMain={isMain} />
        <Share map={map} site={site} />
        {role === 'owner' && <Details map={map} site={site} />}
        {role === 'owner' && <Members map={map} members={members} />}
        {canEdit && (
          <section className="section">
            <h2>Import places</h2>
            <p className="muted">From FacilMap, a file, or a list.</p>
            <a className="button" href={`/${map.slug}?import=1`}><Upload size={16} aria-hidden="true" /> Import</a>
          </section>
        )}
        {role !== 'visitor' && <Contributors base={`/api/maps/${map.slug}`} />}
      </div>
    </main>
  )
}

function You({ map, role, isSignedIn, isMain }) {
  const router = useRouter()
  const task = useTask()
  if (!isSignedIn) {
    return (
      <section className="section">
        <h2>Your account</h2>
        <p className="muted">Sign in to have a map of your own, or to join this one as a member.</p>
        <a className="button primary" href={`/signin?next=/${map.slug}/settings`}>Sign in or create an account</a>
      </section>
    )
  }
  const use = () => task.run(async () => {
    await callApi('/api/account', 'PATCH', { main_map: map.slug })
    router.refresh()
  })
  return (
    <section className="section">
      <h2>For you</h2>
      {role === 'visitor' && <p className="muted">You are looking as a visitor. Members can also plan trips and give hearts: ask the owner to add you.</p>}
      {role !== 'visitor' && isMain && <p className="done">This is your map. It opens when you sign in.</p>}
      {role !== 'visitor' && !isMain && <button className="button" disabled={task.busy} onClick={use}>Use this as my map</button>}
      <TaskMessage task={task} />
      <a className="button" href="/settings">Your account</a>
    </section>
  )
}

function Share({ map, site }) {
  const link = `${site}/${map.slug}`
  const task = useTask()
  return (
    <section className="section">
      <h2>Share</h2>
      <p className="muted">
        {map.is_public
          ? 'Anyone with this link can see and change everything on the map.'
          : 'Anyone with this link can look. Only the owner and members can change something.'}
      </p>
      <p className="notes">{link}</p>
      <button className="button" onClick={() => task.run(() => navigator.clipboard.writeText(link), 'Copied.')}>
        <Copy size={16} aria-hidden="true" /> Copy link
      </button>
      <TaskMessage task={task} />
    </section>
  )
}

function Details({ map, site }) {
  const [form, setForm] = useState({ name: map.name, slug: map.slug, is_public: map.is_public })
  const task = useTask()
  const change = (changes) => setForm({ ...form, ...changes })

  const save = (event) => {
    event.preventDefault()
    task.run(async () => {
      const saved = await callApi(`/api/maps/${map.slug}`, 'PATCH', form)
      // This page has a new address too then, so load it again.
      window.location.replace(`/${saved.slug}/settings`)
    })
  }

  return (
    <section className="section">
      <h2>This map</h2>
      <form onSubmit={save}>
        <label>
          Name
          <input value={form.name} onChange={(event) => change({ name: event.target.value })} required maxLength={60} />
        </label>
        <label>
          Address
          <span className="address">
            <span>{site.replace(/^https?:\/\//, '')}/</span>
            <input value={form.slug} onChange={(event) => change({ slug: event.target.value })} required maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          </span>
          {form.slug !== map.slug && <span className="muted">Links with the old address stop working.</span>}
        </label>
        <fieldset className="choices">
          <legend>Who can change it?</legend>
          <label className="choice">
            <input type="radio" name="public" checked={form.is_public} onChange={() => change({ is_public: true })} />
            <span><strong>Public</strong><span className="muted">Anyone with the link can see, add, change and delete.</span></span>
          </label>
          <label className="choice">
            <input type="radio" name="public" checked={!form.is_public} onChange={() => change({ is_public: false })} />
            <span><strong>Private</strong><span className="muted">Only you and members can change it. Others can look if they have the link, so choose an address that is hard to guess.</span></span>
          </label>
        </fieldset>
        <button className="button primary" disabled={task.busy}>Save</button>
      </form>
      <TaskMessage task={task} />
    </section>
  )
}

function Members({ map, members: atFirst }) {
  const [members, setMembers] = useState(atFirst)
  const [email, setEmail] = useState('')
  const task = useTask()
  const send = (method, address) => callApi(`/api/maps/${map.slug}/members`, method, { email: address })

  const add = (event) => {
    event.preventDefault()
    task.run(async () => {
      setMembers(await send('POST', email))
      setEmail('')
    }, 'Added. Tell them to sign in with that email.')
  }

  return (
    <section className="section">
      <h2>Members</h2>
      <p className="muted">They can change this map, plan trips and give hearts. No email is sent to them.</p>
      {members.length > 0 && (
        <ul className="rows">
          {members.map((member) => (
            <li key={member.email}>
              <span>{member.name || member.email}<br /><small className="muted">{member.name ? member.email : 'Has not signed in yet'}</small></span>
              <button
                className="icon-button"
                aria-label={`Remove ${member.email}`}
                disabled={task.busy}
                onClick={() => task.run(async () => setMembers(await send('DELETE', member.email)), 'Removed.')}
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add}>
        <div className="input-row">
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" aria-label="Email of a new member" required maxLength={200} />
          <button className="button" disabled={task.busy}><UserPlus size={16} aria-hidden="true" /> Add</button>
        </div>
      </form>
      <TaskMessage task={task} />
    </section>
  )
}
