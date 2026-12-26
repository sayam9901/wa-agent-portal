import type { ReactNode } from 'react'
import { NavLink } from './NavLink'
import { Shell } from './Shell'

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <Shell nav={<NavLink href="/admin" icon="companies" label="Companies" />}>
      {children}
    </Shell>
  )
}
