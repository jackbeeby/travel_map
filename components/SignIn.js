'use client'

import { useState } from 'react'
import { Fingerprint, MapPinned } from 'lucide-react'
import { callApi } from '../lib/callApi.js'
import { addPasskey, signInWithPasskey, useHasPasskeys } from '../lib/usePasskey.js'
import { useTask } from '../lib/useTask.js'
import TaskMessage from './TaskMessage.js'

// Signs in with a passkey, or with a code by email. The first time, a code also makes the
// account; then it asks for a name and offers a passkey. `next` is the page to open after.
export default function SignIn({ next }) {
  const [step, setStep] = useState('email') // email, code, name or passkey
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const hasPasskeys = useHasPasskeys()
  const task = useTask()

  const finish = () => window.location.assign(next)
  const submit = (work, done) => (event) => {
    event.preventDefault()
    task.run(work, done)
  }

  const sendCode = async () => {
    await callApi('/api/auth/email', 'POST', { email })
    setCode('')
    setStep('code')
  }
  const checkCode = async () => {
    const user = await callApi('/api/auth/email/check', 'POST', { email, code })
    if (user.name) finish()
    else setStep('name')
  }
  const saveName = async () => {
    await callApi('/api/account', 'PATCH', { name })
    if (hasPasskeys) setStep('passkey')
    else finish()
  }

  return (
    <main className="page">
      <div className="page-content small">
        <div className="page-top"><MapPinned size={26} aria-hidden="true" /> <h1>Travel Map</h1></div>

        <section className="section">
          {step === 'email' && (
            <>
              <h2>Sign in or create an account</h2>
              {hasPasskeys && (
                <button
                  className="button primary wide"
                  disabled={task.busy}
                  onClick={() => task.run(async () => {
                    await signInWithPasskey()
                    finish()
                  })}
                >
                  <Fingerprint size={18} aria-hidden="true" /> Sign in with a passkey
                </button>
              )}
              <form onSubmit={submit(sendCode)}>
                <label>
                  Email
                  <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required maxLength={200} />
                </label>
                <button className="button" disabled={task.busy}>{task.busy ? 'One moment…' : 'Email me a code'}</button>
              </form>
              <p className="muted">New here? Use your email; that makes your account.</p>
            </>
          )}

          {step === 'code' && (
            <>
              <h2>Check your email</h2>
              <p className="muted">We sent a code of 6 digits to {email}. It works for 10 minutes.</p>
              <form onSubmit={submit(checkCode)}>
                <label>
                  Code
                  <input
                    className="code"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={10}
                    required
                    autoFocus
                  />
                </label>
                <button className="button primary" disabled={task.busy}>{task.busy ? 'Checking…' : 'Sign in'}</button>
              </form>
              <button className="link-button" disabled={task.busy} onClick={() => task.run(sendCode, 'A new code is on its way.')}>Send a new code</button>
              <button className="link-button" onClick={() => setStep('email')}>Use another email</button>
            </>
          )}

          {step === 'name' && (
            <>
              <h2>What is your name?</h2>
              <p className="muted">Your initials are shown with the places you add.</p>
              <form onSubmit={submit(saveName)}>
                <label>
                  Name
                  <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required maxLength={60} autoFocus />
                </label>
                <button className="button primary" disabled={task.busy}>Continue</button>
              </form>
            </>
          )}

          {step === 'passkey' && (
            <>
              <h2>Sign in faster next time</h2>
              <p className="muted">With a passkey you use Face ID, Touch ID or your device's lock instead of a code.</p>
              <button
                className="button primary wide"
                disabled={task.busy}
                onClick={() => task.run(async () => {
                  await addPasskey()
                  finish()
                })}
              >
                <Fingerprint size={18} aria-hidden="true" /> Add a passkey
              </button>
              <button className="button wide" onClick={finish}>Not now</button>
            </>
          )}
          <TaskMessage task={task} />
        </section>
      </div>
    </main>
  )
}
