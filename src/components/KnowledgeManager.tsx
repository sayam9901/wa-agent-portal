'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/client-api'
import { Drawer } from '@/components/Drawer'
import { Badge, EmptyState, FormError, PageHeader } from '@/components/ui'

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

const CATEGORY_LABELS: Record<string, string> = {
  faq: 'Common questions',
  product: 'Products and services',
  pricing: 'Prices',
  policy: 'Policies',
  hours: 'Hours and location',
  contact: 'Contact details',
  other: 'Other',
}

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
  agentName,
  items,
}: {
  companyId: string
  agentName: string
  items: KnowledgeRow[]
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(BLANK_DRAFT)
  const [formOpen, setFormOpen] = useState(false)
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
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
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
      closeForm()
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
    router.refresh()
  }

  const needle = filter.trim().toLowerCase()
  const visible = needle
    ? items.filter((i) =>
        `${i.title} ${i.body} ${i.tags} ${i.category}`.toLowerCase().includes(needle),
      )
    : items

  const addButton = (
    <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
      Add answer
    </button>
  )

  return (
    <div>
      <PageHeader
        title="Answers"
        hint={`${agentName} replies only from what's written here. Anything else goes to your team.`}
        action={items.length > 0 ? addButton : undefined}
      />

      {items.length === 0 ? (
        <EmptyState
          title={`${agentName} doesn't know anything yet`}
          body="Start with what customers ask most: opening hours, prices, delivery, refunds. Keep each answer to one topic."
          action={addButton}
        />
      ) : (
        <>
          <input
            type="search"
            aria-label="Search answers"
            className="field max-w-sm mb-6"
            placeholder="Search answers"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {visible.length === 0 ? (
            <p className="text-muted">No answers match &ldquo;{filter}&rdquo;.</p>
          ) : null}
          <div className="xl:columns-2 gap-8">
            {CATEGORIES.map((category) => {
              const group = visible.filter((item) => item.category === category)
              if (group.length === 0) return null
              return (
                <section key={category} className="mb-8 break-inside-avoid">
                  <h2 className="text-xl font-semibold mb-3">{CATEGORY_LABELS[category]}</h2>
                  <ul className="card divide-y divide-line">
                    {group.map((item) => (
                      <li key={item.id} className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold">{item.title}</h3>
                          {item.priority > 0 ? (
                            <Badge tone="accent">Always kept in mind</Badge>
                          ) : null}
                          {item.isActive ? null : <Badge>Off</Badge>}
                        </div>
                        <p
                          className={`mt-1 max-w-[70ch] whitespace-pre-wrap ${
                            item.isActive ? '' : 'text-muted'
                          }`}
                        >
                          {item.body}
                        </p>
                        <div className="flex gap-5 mt-3">
                          <button type="button" className="link" onClick={() => startEdit(item)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="link"
                            onClick={() => toggleActive(item)}
                          >
                            {item.isActive ? 'Turn off' : 'Turn on'}
                          </button>
                          <button
                            type="button"
                            className="link link-danger"
                            onClick={() => remove(item)}
                          >
                            Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      )}

      {formOpen ? (
        <Drawer title={editingId ? 'Edit answer' : 'Add answer'} onClose={closeForm}>
          <form onSubmit={save} className="space-y-5">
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
                What should the agent say?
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
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="k-tags">
                Other words customers use (optional)
              </label>
              <input
                id="k-tags"
                className="field"
                value={draft.tags}
                onChange={(e) => set('tags', e.target.value)}
                placeholder="refund, return, money back"
              />
              <p className="hint">
                Separate with commas. Helps match questions worded differently.
              </p>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-[var(--accent)]"
                checked={draft.priority > 0}
                onChange={(e) => set('priority', e.target.checked ? 1 : 0)}
              />
              <span>
                Always keep in mind
                <span className="hint block">
                  For rules that apply to every chat, such as closing days.
                </span>
              </span>
            </label>

            <FormError message={error} />

            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add answer'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={closeForm}>
                Cancel
              </button>
            </div>
          </form>
        </Drawer>
      ) : null}
    </div>
  )
}
