import { useState } from 'react'
import { callApi } from '../lib/callApi.js'
import { useTask } from '../lib/useTask.js'
import TaskMessage from './TaskMessage.js'

// Makes your own map, and opens it. Everyone can have one.
export default function NewMap() {
  const [name, setName] = useState('')
  const task = useTask()

  const create = (event) => {
    event.preventDefault()
    task.run(async () => {
      await callApi('/api/maps', 'POST', { name })
      window.location.assign('/')
    })
  }

  return (
    <form onSubmit={create}>
      <div className="input-row">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name of your map" aria-label="Name of your map" required maxLength={60} />
        <button className="button primary" disabled={task.busy}>Start</button>
      </div>
      <TaskMessage task={task} />
    </form>
  )
}
