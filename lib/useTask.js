import { useState } from 'react'

// For a button that does something on the server: whether it is busy, what went wrong,
// and what to say afterwards.
export function useTask() {
  const [state, setState] = useState({ busy: false, error: '', done: '' })

  async function run(work, done = '') {
    setState({ busy: true, error: '', done: '' })
    try {
      await work()
      setState({ busy: false, error: '', done })
    } catch (problem) {
      setState({ busy: false, error: problem.message, done: '' })
    }
  }

  return { ...state, run }
}
