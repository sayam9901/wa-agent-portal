'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/client-api'
import { Badge, EmptyState, FormError } from '@/components/ui'
import { relativeTime } from '@/lib/format'

export type KnowledgeRow = {
  id: string
  title: string
  body: string
  category: string
  tags: string
  priority: number
  isActive: boolean
  updatedAt: string | Date
}

const CATEGORIES = [
  'faq',
  'product',
  'pricing',
  'policy',
  'hours',
  'contact',
  'other',
] as const

type Draft = {
  title: string
  body: string
  category: (typeof CATEGORIES)[number]
  tags: string
  priority: number
  isActive: boolean
}

const BLANK_DRAFT: Draft = {
  title: '',
  body: '',
  category: 'faq',
  tags: '',
  priority: 0,
  isActive: true,
}

export function KnowledgeManager({
  companyId,
  items,
}: {
  companyId: string
  items: KnowledgeRow[]
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(BLANK_DRAFT)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState('')

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  function startEdit(item: KnowledgeRow) {
    setEditingId(item.id)
    setDraft({
      title: item.title,
      body: item.body,
      category: (CATEGORIES as readonly string[]).includes(item.category)
        ? (item.category as Draft['category'])
        : 'other',
      tags: item.tags,
      priority: item.priority,
      isActive: item.isActive,
    })
    setError(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingId(null)
    setDraft(BLANK_DRAFT)
    setError(null)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (editingId) {
        await api(`/api/knowledge/${editingId}`, { method: 'PATCH', json: draft })
      } else {
        await api(`/api/companies/${companyId}/knowledge`, {
          method: 'POST',
          json: draft,
        })
      }
      cancelEdit()
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(item: KnowledgeRow) {
    await api(`/api/knowledge/${item.id}`, {
      method: 'PATCH',
      json: { isActive: !item.isActive },
    }).catch(() => {})
    router.refresh()
  }

  async function remove(item: KnowledgeRow) {
    if (!confirm(`Delete “${item.title}”? This cannot be undone.`)) return
    await api(`/api/knowledge/${item.id}`, { method: 'DELETE' }).catch(() => {})
    if (editingId === item.id) cancelEdit()
    router.refresh()
  }

  const needle = filter.trim().toLowerCase()
  const visible = needle
    ? items.filter((i) =>
        `${i.title} ${i.body} ${i.tags} ${i.category}`.toLowerCase().includes(needle),
      )
    : items

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <input
            className="field max-w-xs"
            placeholder="Filter entries…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <span className="text-xs text-muted tabular-nums">
            {visible.length} of {items.length}
          </span>
        </div>

        {items.length === 0 ? (
          <EmptyState
            title="Knowledge base is empty"
            body="Add anything the bot should be able to tell customers: opening hours, refund policy, pricing tiers, product specs, delivery timelines. One topic per entry works best."
          />
        ) : visible.length === 0 ? (
          <p className="card p-5 text-sm text-muted">No entries match that filter.</p>
        ) : (
          <ul className="space-y-3">
            {visible.map((item) => (
              <li
                key={item.id}
                className={`card p-4 ${item.isActive ? '' : 'opacity-60'} ${
                  editingId === item.id ? 'border-accent' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-medium truncate">{item.title}</h3>
                      <Badge>{item.category}</Badge>
                      {item.priority > 0 ? (
                        <Badge tone="accent">always included</Badge>
                      ) : null}
                      {item.isActive ? null : <Badge tone="warn">off</Badge>}
                    </div>
                    <p className="text-sm text-muted mt-1.5 whitespace-pre-wrap line-clamp-3">
                      {item.body}
                    </p>
                    <p className="text-xs text-muted mt-2">
                      {item.tags ? `${item.tags} · ` : ''}
                      updated {relativeTime(item.updatedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-line">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => startEdit(item)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => toggleActive(item)}
                  >
                    {item.isActive ? 'Disable' : 'Enable'}
                  </button>
                  <span className="flex-1" />
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => remove(item)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={save} className="card p-5 lg:sticky lg:top-20 space-y-4">
        <h2 className="font-semibold tracking-tight">
          {editingId ? 'Edit entry' : 'Add entry'}
        </h2>

        <div>
          <label className="label" htmlFor="k-title">
            Title
          </label>
          <input
            id="k-title"
            className="field"
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="Refund policy"
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="k-body">
            Content
          </label>
          <textarea
            id="k-body"
            className="field min-h-40"
            value={draft.body}
            onChange={(e) => set('body', e.target.value)}
            placeholder="Refunds are available within 14 days of delivery on unopened items. Customer pays return shipping unless the item arrived damaged."
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="k-category">
              Category
            </label>
            <select
              id="k-category"
              className="field"
              value={draft.category}
              onChange={(e) => set('category', e.target.value as Draft['category'])}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="k-priority">
              Priority
            </label>
            <input
              id="k-priority"
              type="number"
              min={0}
              max={10}
              className="field"
              value={draft.priority}
              onChange={(e) => set('priority', Number(e.target.value))}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="k-tags">
            Tags
          </label>
          <input
            id="k-tags"
            className="field"
            value={draft.tags}
            onChange={(e) => set('tags', e.target.value)}
            placeholder="refund, return, money back"
          />
          <p className="text-xs text-muted mt-1.5">
            Comma-separated. These boost matching when a customer uses different
            words than your title.
          </p>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-[var(--accent)]"
            checked={draft.isActive}
            onChange={(e) => set('isActive', e.target.checked)}
          />
          <span className="text-sm">
            Active
            <span className="block text-xs text-muted mt-0.5">
              Priority above 0 pins this entry into every reply&apos;s context.
            </span>
          </span>
        </label>

        <FormError message={error} />

        <div className="flex items-center gap-2">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : editingId ? 'Save entry' : 'Add entry'}
          </button>
          {editingId ? (
            <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </div>
  )
}
