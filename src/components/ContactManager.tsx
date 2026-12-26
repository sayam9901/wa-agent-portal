'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/client-api'
import { Drawer } from '@/components/Drawer'
import { Avatar, ChatStatus, EmptyState, FormError, PageHeader } from '@/components/ui'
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
  sendGreeting: false,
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
  const [formOpen, setFormOpen] = useState(false)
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
          `Customer added, but the opening message was not sent: ${result.greeting.error}`,
        )
      } else if (result.greeting) {
        setNotice('Customer added and opening message sent.')
      } else {
        setNotice('Customer added.')
      }
      setDraft(BLANK)
      setFormOpen(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add customer')
    } finally {
      setBusy(false)
    }
  }

  async function remove(contact: ContactRow) {
    if (
      !confirm(
        `Remove ${contact.name || prettyNumber(contact.waId)}? Their chat will be deleted too.`,
      )
    )
      return
    await api(`/api/contacts/${contact.id}`, { method: 'DELETE' }).catch(() => {})
    router.refresh()
  }

  const addButton = (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        setNotice(null)
        setFormOpen(true)
      }}
    >
      Add customer
    </button>
  )

  return (
    <div>
      <PageHeader
        title="Customers"
        hint="Anyone who messages your WhatsApp number is added here automatically."
        action={contacts.length > 0 ? addButton : undefined}
      />

      {notice ? (
        <p role="status" className="bg-accent-soft text-accent-text rounded-md px-4 py-3 mb-5">
          {notice}
        </p>
      ) : null}

      {contacts.length === 0 ? (
        <EmptyState
          title="No customers yet"
          body="Add one to try a chat with your agent before going live."
          action={addButton}
        />
      ) : (
        <ul className="card divide-y divide-line">
          {contacts.map((contact) => {
            const conversation = contact.conversations[0]
            return (
              <li
                key={contact.id}
                className="px-4 py-3 flex items-center gap-x-4 gap-y-2 flex-wrap"
              >
                <Avatar name={contact.name} waId={contact.waId} />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium truncate">
                    {contact.name || prettyNumber(contact.waId)}
                  </p>
                  <p className="text-sm text-muted truncate">
                    {[contact.name && prettyNumber(contact.waId), contact.email, contact.notes]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
                {conversation ? <ChatStatus status={conversation.status} /> : null}
                <span className="text-sm text-muted">
                  {relativeTime(conversation?.lastMessageAt ?? contact.createdAt)}
                </span>
                {conversation ? (
                  <Link
                    href={`/companies/${companyId}/inbox?c=${conversation.id}`}
                    className="link"
                  >
                    Open chat
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="link link-danger"
                  onClick={() => remove(contact)}
                >
                  Remove
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {formOpen ? (
        <Drawer title="Add customer" onClose={() => setFormOpen(false)}>
          <form onSubmit={add} className="space-y-5">
            <div>
              <label className="label" htmlFor="c-waid">
                WhatsApp number
              </label>
              <input
                id="c-waid"
                className="field"
                value={draft.waId}
                onChange={(e) => set('waId', e.target.value)}
                placeholder="+91 98765 43210"
                required
              />
              <p className="hint">
                Include the country code.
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
                Notes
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
                Extra details as JSON (optional)
              </label>
              <textarea
                id="c-attrs"
                className="field"
                value={draft.attributes}
                onChange={(e) => set('attributes', e.target.value)}
                placeholder={'{"plan":"pro","order_id":"AC-4821"}'}
              />
              <p className="hint">
                Your agent can use these in its answers.
              </p>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-[var(--accent)]"
                checked={draft.sendGreeting}
                onChange={(e) => set('sendGreeting', e.target.checked)}
              />
              <span>
                Send the opening message now
                <span className="hint block">
                  Only works if they messaged you in the last 24 hours.{' '}
                  {hasGreeting ? '' : 'A standard greeting is used.'}
                </span>
              </span>
            </label>

            <FormError message={error} />

            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Adding…' : 'Add customer'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setFormOpen(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Drawer>
      ) : null}
    </div>
  )
}
