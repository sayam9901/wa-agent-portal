'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ComponentProps } from 'react'
import { Icon } from './icons'

export function NavLink({
  href,
  icon,
  label,
  exact = false,
  count = 0,
}: {
  href: string
  icon: ComponentProps<typeof Icon>['name']
  label: string
  exact?: boolean
  /** Chats waiting for a person. */
  count?: number
}) {
  const pathname = usePathname()
  const active = exact ? pathname === href : pathname.startsWith(href)

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-1.5 lg:gap-2.5 rounded-md px-2 lg:px-3 min-h-10 max-lg:text-[0.9375rem] whitespace-nowrap ${
        active ? 'bg-white/12 text-white font-medium' : 'hover:bg-side-hover hover:text-white'
      }`}
    >
      <span className="hidden lg:block">
        <Icon name={icon} />
      </span>
      {label}
      {count > 0 ? (
        <span className="ml-auto rounded bg-marigold text-side px-1.5 text-sm font-semibold">
          {count}
          <span className="sr-only"> waiting for a person</span>
        </span>
      ) : null}
    </Link>
  )
}
