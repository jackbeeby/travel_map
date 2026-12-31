'use client'

import { MapPinned } from 'lucide-react'
import { callApi } from '../lib/callApi.js'
import { useTask } from '../lib/useTask.js'
import NewMap from './NewMap.js'
import TaskMessage from './TaskMessage.js'

// For someone who has no map yet: join one that is shared with them, or start their own.
export default function ChooseMap({ email, maps }) {
  const task = useTask()

  const open = (map) => task.run(async () => {
    await callApi('/api/account', 'PATCH', { main_map: map.slug })
    window.location.assign('/')
  })

  return (
    <main className="page">
      <div className="page-content small">
        <div className="page-top"><MapPinned size={26} aria-hidden="true" /> <h1>Travel Map</h1></div>

        <section className="section">
          <h2>{maps.length > 0 ? 'Choose your map' : 'Join a shared map'}</h2>
          {maps.length > 0 ? (
            <ul className="rows">
              {maps.map((map) => (
                <li key={map.slug}>
                  <span>{map.name}<br /><small className="muted">{map.is_mine ? 'Your own map' : `Shared by ${map.owner_name || 'someone else'}`}</small></span>
                  <button className="button primary" disabled={task.busy} onClick={() => open(map)}>{map.is_mine ? 'Open' : 'Join'}</button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="muted">Ask the owner to add {email} under Members in the settings of their map. Then look again.</p>
              <button className="button" onClick={() => window.location.reload()}>Look again</button>
            </>
          )}
          <TaskMessage task={task} />
        </section>

        {!maps.some((map) => map.is_mine) && (
          <section className="section">
            <h2>Or start your own</h2>
            <p className="muted">It is private at first. You can invite others later.</p>
            <NewMap />
          </section>
        )}
      </div>
    </main>
  )
}
