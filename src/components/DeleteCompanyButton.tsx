'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/client-api'

export function DeleteCompanyButton({
  companyId,
  companyName,
}: {
  companyId: string
  companyName: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    if (
      !confirm(
        `Delete “${companyName}” along with all of its knowledge, contacts and conversations? This cannot be undone.`,
      )
    )
      return
    setBusy(true)
    setError(null)
    try {
      await api(`/api/companies/${companyId}`, { method: 'DELETE' })
      router.push('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete company')
      setBusy(false)
    }
  }

  return (
    <div>
      <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
        {busy ? 'Deleting…' : 'Delete company'}
      </button>
      {error ? <p className="text-sm text-danger mt-2">{error}</p> : null}
    </div>
  )
}
