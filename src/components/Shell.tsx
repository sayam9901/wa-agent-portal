import Link from 'next/link'
import type { ReactNode } from 'react'
import { getUser } from '@/lib/auth'
import { Logo } from './icons'
import { LogoutButton } from './LogoutButton'

/** Sidebar on desktop, a top bar with a scrolling menu on phones. */
export async function Shell({
  children,
  heading,
  nav,
}: {
  children: ReactNode
  heading?: ReactNode
  nav: ReactNode
}) {
  const user = await getUser()

  return (
    <div className="h-dvh flex flex-col lg:flex-row">
      <aside className="on-dark bg-side text-side-text shrink-0 lg:w-60 flex flex-col">
        <div className="flex items-center justify-between px-4 lg:px-5 h-14 lg:h-16">
          <Link href="/" aria-label="Relay home" className="rounded">
            <Logo />
          </Link>
          <div className="lg:hidden">
            <LogoutButton />
          </div>
        </div>
        {heading ? <div className="px-4 lg:px-5 lg:pb-5">{heading}</div> : null}
        <nav className="flex lg:flex-col gap-0.5 lg:gap-1 px-2 lg:px-3 py-2 lg:py-0 overflow-x-auto">
          {nav}
        </nav>
        <div className="hidden lg:block mt-auto px-5 py-4 border-t border-white/10 text-sm">
          <p className="truncate mb-1" title={user?.email}>
            {user?.email}
          </p>
          <LogoutButton />
        </div>
      </aside>
      <main className="flex-1 min-w-0 min-h-0 overflow-y-auto">{children}</main>
    </div>
  )
}
