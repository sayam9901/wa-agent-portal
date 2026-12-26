'use client'

import { useState } from 'react'
import { FormError } from '@/components/ui'
import { api } from '@/lib/client-api'

export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { redirectTo } = await api<{ redirectTo: string }>('/api/auth/login', {
        method: 'POST',
        json: { email, password },
      })
      // Full load, so no page cached for a previous user survives.
      window.location.href = redirectTo
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log in')
      setBusy(false)
    }
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-5">
      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className="field h-12"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={visible ? 'text' : 'password'}
            className="field h-12 pr-18"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible((v) => !v)}
            className="link absolute inset-y-0 right-0 px-4"
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>
      <FormError message={error} />
      <button type="submit" className="btn btn-primary w-full h-12" disabled={busy}>
        {busy ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  )
}
