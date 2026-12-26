'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormError, FormSection } from '@/components/ui'
import { api } from '@/lib/client-api'

/** Admin only: who can log in as this company. */
export function ClientLogins({
  companyId,
  emails,
}: {
  companyId: string
  emails: string[]
}) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await api<{ email: string; created: boolean }>(
        `/api/companies/${companyId}/users`,
        { method: 'POST', json: { email, password } },
      )
      setNotice(
        result.created
          ? `Login created for ${result.email}.`
          : `Password changed for ${result.email}.`,
      )
      setEmail('')
      setPassword('')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save login')
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormSection
      title="Client logins"
      hint="People who can log in and see only this company. Enter an existing email to change its password."
    >
      {emails.length > 0 ? (
        <ul className="mb-5">
          {emails.map((item) => (
            <li key={item}>
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted mb-5">No logins yet.</p>
      )}
      <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            className="field"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="login-password">
            Password (10+ characters)
          </label>
          <input
            id="login-password"
            type="password"
            className="field"
            autoComplete="new-password"
            minLength={10}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <div className="sm:col-span-2 space-y-3">
          <FormError message={error} />
          {notice ? <p className="text-accent-text">{notice}</p> : null}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save login'}
          </button>
        </div>
      </form>
    </FormSection>
  )
}
