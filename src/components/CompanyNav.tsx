'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { segment: '', label: 'Overview' },
  { segment: 'knowledge', label: 'Knowledge base' },
  { segment: 'contacts', label: 'Contacts' },
  { segment: 'inbox', label: 'Inbox' },
  { segment: 'settings', label: 'Settings' },
]

export function CompanyNav({
  companyId,
  needsHumanCount,
}: {
  companyId: string
  needsHumanCount: number
}) {
  const pathname = usePathname()
  const base = `/companies/${companyId}`

  return (
    <nav className="space-y-1">
      {TABS.map((tab) => {
        const href = tab.segment ? `${base}/${tab.segment}` : base
        const active = tab.segment
          ? pathname.startsWith(href)
          : pathname === base || pathname === `${base}/`

        return (
          <Link
            key={tab.label}
            href={href}
            className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
              active
                ? 'bg-accent-soft text-accent-text font-medium'
                : 'text-muted hover:bg-panel-2 hover:text-ink'
            }`}
          >
            {tab.label}
            {tab.segment === 'inbox' && needsHumanCount > 0 ? (
              <span className="badge bg-warn-soft text-warn tabular-nums">
                {needsHumanCount}
              </span>
            ) : null}
          </Link>
        )
      })}
    </nav>
  )
}
