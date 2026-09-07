import type { ReactNode } from 'react'

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'accent' | 'warn' | 'danger'
}) {
  const styles: Record<string, string> = {
    neutral: 'bg-panel-2 text-muted border-line',
    accent: 'bg-accent-soft text-accent-text border-transparent',
    warn: 'bg-warn-soft text-warn border-transparent',
    danger: 'bg-danger-soft text-danger border-transparent',
  }
  return <span className={`badge ${styles[tone]}`}>{children}</span>
}

export function StatusBadge({ status }: { status: string }) {
  if (status === 'needs_human') return <Badge tone="warn">Needs human</Badge>
  if (status === 'closed') return <Badge>Closed</Badge>
  return <Badge tone="accent">Open</Badge>
}

export function SectionHeading({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {hint ? <p className="text-sm text-muted mt-0.5 max-w-2xl">{hint}</p> : null}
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
    <div className="card p-8 text-center">
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted mt-1 mx-auto max-w-md">{body}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="card px-4 py-3">
      <p className="text-xs uppercase tracking-wide text-muted font-semibold">
        {label}
      </p>
      <p className="text-2xl font-semibold mt-1 tabular-nums">{value}</p>
    </div>
  )
}

/** Inline form error list returned by the API's zod validation. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="text-sm text-danger bg-danger-soft border border-transparent rounded-lg px-3 py-2">
      {message}
    </p>
  )
}
