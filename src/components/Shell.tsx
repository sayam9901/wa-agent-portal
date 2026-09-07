import Link from 'next/link'
import type { ReactNode } from 'react'

export function Shell({
  children,
  sidebar,
}: {
  children: ReactNode
  sidebar?: ReactNode
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line bg-panel/80 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto max-w-[1400px] px-5 h-14 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span
              aria-hidden
              className="size-7 rounded-lg bg-accent grid place-items-center text-[#04150c] font-bold text-sm"
            >
              R
            </span>
            <span className="font-semibold tracking-tight">Relay</span>
            <span className="text-xs text-muted hidden sm:inline">
              WhatsApp AI agents
            </span>
          </Link>
          <div className="flex-1" />
          <Link href="/companies/new" className="btn btn-primary">
            New company
          </Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1400px] flex-1 flex">
        {sidebar ? (
          <aside className="hidden lg:block w-64 shrink-0 border-r border-line px-4 py-6">
            {sidebar}
          </aside>
        ) : null}
        <main className="flex-1 min-w-0 px-5 py-6">{children}</main>
      </div>
    </div>
  )
}
