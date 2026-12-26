import type { ReactNode } from 'react'
import { initials } from '@/lib/format'

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'accent' | 'warn' | 'danger'
}) {
  const styles = {
    neutral: 'bg-panel-2 text-muted',
    accent: 'bg-accent-soft text-accent-text',
    warn: 'bg-warn-soft text-warn',
    danger: 'bg-danger-soft text-danger',
  }
  return <span className={`badge ${styles[tone]}`}>{children}</span>
}

/** Says nothing when the agent is handling the chat: that's the normal case. */
export function ChatStatus({
  status,
  botPaused = false,
}: {
  status: string
  botPaused?: boolean
}) {
  if (status === 'needs_human') return <Badge tone="warn">Needs a person</Badge>
  if (status === 'closed') return <Badge>Closed</Badge>
  if (botPaused) return <Badge tone="warn">With your team</Badge>
  return null
}

export function Avatar({ name, waId }: { name: string | null; waId: string }) {
  return (
    <span
      aria-hidden
      className="size-10 shrink-0 rounded-full bg-side text-white grid place-items-center text-sm font-medium"
    >
      {initials(name, waId)}
    </span>
  )
}

export function PageHeader({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-7">
      <div>
        <h1 className="page-title">{title}</h1>
        {hint ? <p className="text-muted mt-1 max-w-[60ch]">{hint}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="card px-6 py-10">
      <p className="text-lg font-semibold">{title}</p>
      <p className="text-muted mt-1 max-w-[55ch]">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

/** A settings block: what it is on the left, the fields on the right. */
export function FormSection({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section className="grid md:grid-cols-[16rem_minmax(0,1fr)] max-w-6xl gap-x-10 gap-y-4 py-8 border-t border-line">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint ? <p className="text-muted mt-1">{hint}</p> : null}
      </div>
      <div>{children}</div>
    </section>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="text-danger bg-danger-soft rounded-md px-3 py-2">
      {message}
    </p>
  )
}
