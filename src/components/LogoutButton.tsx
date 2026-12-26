'use client'

import { api } from '@/lib/client-api'

export function LogoutButton() {
  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {})
    // Full load, so no page cached for this user survives.
    window.location.href = '/login'
  }

  return (
    <button type="button" className="cursor-pointer text-white underline-offset-4 hover:underline" onClick={logout}>
      Log out
    </button>
  )
}
