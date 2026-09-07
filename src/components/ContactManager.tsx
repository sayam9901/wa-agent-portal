'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/client-api'
import { FormError, StatusBadge } from '@/components/ui'
import { prettyNumber, relativeTime } from '@/lib/format'

export type ContactRow = {
  id: string
  waId: string
  name: string | null
  email: string | null
  notes: string | null
  createdAt: string | Date
  conversations: {
    id: string
    status: string
    lastMessageAt: string | Date
  }[]
}

type Draft = {
  waId: string
  name: string
  email: string
  notes: string
  attributes: string
  sendGreeting: boolean
}

const BLANK: Draft = {
  waId: '',
  name: '',
  email: '',
  notes: '',
  attributes: '',
  sendGreeting: true,
}

export function ContactManager({
  companyId,
  contacts,
  hasGreeting,
}: {
  companyId: string
  contacts: ContactRow[]
  hasGreeting: boolean
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(BLANK)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  async function add(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await api<{
        conversationId: string
        greeting: { status: string; error: string | null } | null
      }>(`/api/companies/${companyId}/contacts`, {
        method: 'POST',
        json: { ...draft, attributes: draft.attributes.trim() || '{}' },
      })

      if (result.greeting?.status === 'failed') {
        setNotice(
          `Contact saved, but the opening message did not send: ${result.greeting.error}`,
        )
      } else if (result.greeting) {
        setNotice('Contact saved and opening message sent.')
      } else {
        setNotice('Contact saved.')
      }
      setDraft(BLANK)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save contact')
    } finally {
      setBusy(false)
    }
  }

  async function remove(contact: ContactRow) {
    if (
      !confirm(
        `Remove ${contact.name || prettyNumber(contact.waId)}? Their conversation history will be deleted too.`,
      )
    )
      return
    await api(`/api/contacts/${contact.id}`, { method: 'DELETE' }).catch(() => {})
    router.refresh()
  }

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
      <div>
        {contacts.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="font-medium">No contacts yet</p>
            <p className="text-sm text-muted mt-1 mx-auto max-w-md">
              Add a customer&apos;s WhatsApp number on the right. Tick &ldquo;send
              opening message&rdquo; and the bot will start the conversation
              immediately.
            </p>
          </div>
        ) : (
          <ul className="card divide-y divide-[var(--border)]">
            {contacts.map((contact) => {
              const conversation = contact.conversations[0]
              return (
                <li
                  key={contact.id}
                  className="px-4 py-3.5 flex items-center gap-4 flex-wrap"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm truncate">
                      {contact.name || 'Unnamed contact'}
                    </p>
                    <p className="text-xs text-muted font-mono mt-0.5">
                      {prettyNumber(contact.waId)}
                      {contact.email ? ` · ${contact.email}` : ''}
                    </p>
                    {contact.notes ? (
                      <p className="text-xs text-muted mt-1 line-clamp-1">
                        {contact.notes}
                      </p>
                    ) : null}
                  </div>

                  {conversation ? <StatusBadge status={conversation.status} /> : null}

                  <span className="text-xs text-muted w-20 text-right">
                    {conversation
                      ? relativeTime(conversation.lastMessageAt)
                      : relativeTime(contact.createdAt)}
                  </span>

                  {conversation ? (
                    <Link
                      href={`/companies/${companyId}/inbox?c=${conversation.id}`}
                      className="btn btn-ghost"
                    >
                      Open chat
                    </Link>
                  ) : null}

                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => remove(contact)}
                  >
                    Remove
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <form onSubmit={add} className="card p-5 lg:sticky lg:top-20 space-y-4">
        <h2 className="font-semibold tracking-tight">Add contact</h2>

        <div>
          <label className="label" htmlFor="c-waid">
            WhatsApp number
          </label>
          <input
            id="c-waid"
            className="field font-mono"
            value={draft.waId}
            onChange={(e) => set('waId', e.target.value)}
            placeholder="+91 98765 43210"
            required
          />
          <p className="text-xs text-muted mt-1.5">
            Include the country code. Spaces, dashes and + are stripped
            automatically.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="c-name">
            Name
          </label>
          <input
            id="c-name"
            className="field"
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Priya Sharma"
          />
        </div>

        <div>
          <label className="label" htmlFor="c-email">
            Email
          </label>
          <input
            id="c-email"
            className="field"
            value={draft.email}
            onChange={(e) => set('email', e.target.value)}
            placeholder="priya@example.com"
          />
        </div>

        <div>
          <label className="label" htmlFor="c-notes">
            Internal notes
          </label>
          <textarea
            id="c-notes"
            className="field"
            value={draft.notes}
            onChange={(e) => set('notes', e.target.value)}
            placeholder="Enterprise customer since 2023. Prefers Hindi."
          />
        </div>

        <div>
          <label className="label" htmlFor="c-attrs">
            Known details (JSON)
          </label>
          <textarea
            id="c-attrs"
            className="field font-mono text-xs"
            value={draft.attributes}
            onChange={(e) => set('attributes', e.target.value)}
            placeholder={'{"plan":"pro","order_id":"AC-4821"}'}
          />
          <p className="text-xs text-muted mt-1.5">
            Passed to the agent so it can answer without asking. Leave blank if
            unused.
          </p>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-[var(--accent)]"
            checked={draft.sendGreeting}
            onChange={(e) => set('sendGreeting', e.target.checked)}
          />
          <span className="text-sm">
            Send opening message now
            <span className="block text-xs text-muted mt-0.5">
              {hasGreeting
                ? 'Uses the opening message from this company’s settings.'
                : 'No opening message set — a sensible default will be used.'}
            </span>
          </span>
        </label>

        <FormError message={error} />
        {notice ? (
          <p className="text-sm text-accent-text bg-accent-soft rounded-lg px-3 py-2">
            {notice}
          </p>
        ) : null}

        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Saving…' : 'Add contact'}
        </button>

        <p className="text-xs text-muted">
          WhatsApp only allows free-form outbound messages within 24 hours of the
          customer&apos;s last message. Outside that window you need an approved
          message template.
        </p>
      </form>
    </div>
  )
}
