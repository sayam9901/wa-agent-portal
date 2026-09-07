'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/client-api'
import { Badge, StatusBadge } from '@/components/ui'
import { clockTime, prettyNumber, relativeTime } from '@/lib/format'

type Stamp = string | Date

export type ConversationRow = {
  id: string
  status: string
  botPaused: boolean
  handoffReason: string | null
  lastMessageAt: Stamp
  contact: { id: string; name: string | null; waId: string }
  messages: { body: string; role: string; createdAt: Stamp }[]
  _count: { messages: number }
}

export type MessageRow = {
  id: string
  role: string
  body: string
  status: string
  error: string | null
  latencyMs: number | null
  createdAt: Stamp
}

export type ConversationDetail = {
  id: string
  status: string
  botPaused: boolean
  handoffReason: string | null
  contact: { name: string | null; waId: string; email: string | null }
  company: { agentName: string }
  messages: MessageRow[]
}

export function Inbox({
  companyId,
  initialConversations,
  initialDetail,
}: {
  companyId: string
  initialConversations: ConversationRow[]
  initialDetail: ConversationDetail | null
}) {
  const [conversations, setConversations] =
    useState<ConversationRow[]>(initialConversations)
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDetail?.id ?? null,
  )
  const [detail, setDetail] = useState<ConversationDetail | null>(initialDetail)
  const [draft, setDraft] = useState('')
  const [simulated, setSimulated] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const loadConversations = useCallback(async () => {
    try {
      const { conversations: rows } = await api<{ conversations: ConversationRow[] }>(
        `/api/companies/${companyId}/conversations`,
      )
      setConversations(rows)
    } catch {
      // Transient failure — the next event or action will refresh.
    }
  }, [companyId])

  const loadDetail = useCallback(async (conversationId: string) => {
    try {
      const { conversation } = await api<{ conversation: ConversationDetail }>(
        `/api/conversations/${conversationId}`,
      )
      setDetail(conversation)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load conversation')
    }
  }, [])

  function select(conversationId: string) {
    if (conversationId === selectedId) return
    setSelectedId(conversationId)
    setError(null)
    void loadDetail(conversationId)
  }

  // Subscribe to server-pushed activity and refresh what changed. This is a
  // genuine external subscription, so state updates happen in the callback.
  useEffect(() => {
    const source = new EventSource(`/api/companies/${companyId}/stream`)
    source.onopen = () => setLive(true)
    source.onerror = () => setLive(false)
    source.onmessage = (event) => {
      const payload = JSON.parse(event.data) as { conversationId: string }
      void loadConversations()
      setSelectedId((current) => {
        if (current && payload.conversationId === current) void loadDetail(current)
        return current
      })
    }
    return () => source.close()
  }, [companyId, loadConversations, loadDetail])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [detail?.messages.length])

  async function refresh() {
    await Promise.all([
      loadConversations(),
      selectedId ? loadDetail(selectedId) : Promise.resolve(),
    ])
  }

  async function sendReply(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedId || !draft.trim()) return
    setBusy(true)
    setError(null)
    try {
      await api(`/api/conversations/${selectedId}/messages`, {
        method: 'POST',
        json: { body: draft.trim() },
      })
      setDraft('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send')
    } finally {
      setBusy(false)
    }
  }

  async function simulate(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedId || !simulated.trim()) return
    setBusy(true)
    setError(null)
    try {
      await api(`/api/conversations/${selectedId}/simulate`, {
        method: 'POST',
        json: { body: simulated.trim() },
      })
      setSimulated('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent turn failed')
    } finally {
      setBusy(false)
    }
  }

  async function patchConversation(patch: {
    botPaused?: boolean
    status?: 'open' | 'needs_human' | 'closed'
  }) {
    if (!selectedId) return
    await api(`/api/conversations/${selectedId}`, {
      method: 'PATCH',
      json: patch,
    }).catch(() => {})
    await refresh()
  }

  return (
    <div className="grid lg:grid-cols-[320px_minmax(0,1fr)] gap-4 items-start">
      {/* Conversation list ---------------------------------------------- */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex items-center gap-2">
          <span className="text-sm font-semibold">Conversations</span>
          <span className="flex-1" />
          <span
            className="flex items-center gap-1.5 text-xs text-muted"
            title={live ? 'Live updates connected' : 'Reconnecting…'}
          >
            <span
              aria-hidden
              className={`size-1.5 rounded-full ${
                live ? 'bg-accent' : 'bg-[var(--muted)]'
              }`}
            />
            {live ? 'live' : 'offline'}
          </span>
        </div>

        {conversations.length === 0 ? (
          <p className="p-4 text-sm text-muted">
            No conversations yet. Add a contact, or wait for someone to message the
            company&apos;s number.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)] max-h-[70vh] overflow-y-auto">
            {conversations.map((conversation) => {
              const active = conversation.id === selectedId
              const last = conversation.messages[0]
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => select(conversation.id)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      active ? 'bg-accent-soft' : 'hover:bg-panel-2'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-medium truncate ${
                          active ? 'text-accent-text' : ''
                        }`}
                      >
                        {conversation.contact.name ||
                          prettyNumber(conversation.contact.waId)}
                      </span>
                      <span className="flex-1" />
                      <span className="text-xs text-muted shrink-0">
                        {relativeTime(conversation.lastMessageAt)}
                      </span>
                    </div>
                    <p className="text-xs text-muted truncate mt-1">
                      {last
                        ? `${last.role === 'user' ? '' : '↩ '}${last.body}`
                        : 'No messages yet'}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2">
                      <StatusBadge status={conversation.status} />
                      {conversation.botPaused ? (
                        <Badge tone="warn">bot off</Badge>
                      ) : null}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Chat pane ------------------------------------------------------ */}
      {!detail ? (
        <div className="card p-8 text-sm text-muted">
          Select a conversation to see the transcript.
        </div>
      ) : (
        <div className="card flex flex-col overflow-hidden">
          <header className="px-4 py-3 border-b border-line flex items-center gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="font-semibold truncate">
                {detail.contact.name || prettyNumber(detail.contact.waId)}
              </p>
              <p className="text-xs text-muted font-mono">
                {prettyNumber(detail.contact.waId)}
                {detail.contact.email ? ` · ${detail.contact.email}` : ''}
              </p>
            </div>
            <span className="flex-1" />
            <StatusBadge status={detail.status} />
            {detail.botPaused ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => patchConversation({ botPaused: false, status: 'open' })}
              >
                Hand back to bot
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => patchConversation({ botPaused: true })}
              >
                Pause bot
              </button>
            )}
            {detail.status === 'closed' ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => patchConversation({ status: 'open' })}
              >
                Reopen
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => patchConversation({ status: 'closed' })}
              >
                Close
              </button>
            )}
          </header>

          {detail.handoffReason ? (
            <div className="px-4 py-2.5 bg-warn-soft text-warn text-sm border-b border-line">
              <strong className="font-semibold">Handoff:</strong> {detail.handoffReason}
            </div>
          ) : null}

          <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3 min-h-[45vh] max-h-[55vh]">
            {detail.messages.length === 0 ? (
              <p className="text-sm text-muted">No messages yet.</p>
            ) : (
              detail.messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  agentName={detail.company.agentName}
                />
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-line p-4 space-y-3">
            <form onSubmit={sendReply} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="label" htmlFor="reply">
                  Reply as a human (pauses the bot)
                </label>
                <textarea
                  id="reply"
                  className="field min-h-[2.75rem] h-11"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message…"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void sendReply(e)
                    }
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary h-11"
                disabled={busy || !draft.trim()}
              >
                Send
              </button>
            </form>

            <form onSubmit={simulate} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="label" htmlFor="simulate">
                  Test the agent — send as if the customer wrote it
                </label>
                <input
                  id="simulate"
                  className="field"
                  value={simulated}
                  onChange={(e) => setSimulated(e.target.value)}
                  placeholder="What are your opening hours?"
                />
              </div>
              <button
                type="submit"
                className="btn btn-ghost h-11"
                disabled={busy || !simulated.trim()}
              >
                {busy ? 'Thinking…' : 'Run turn'}
              </button>
            </form>

            {error ? <p className="text-sm text-danger">{error}</p> : null}
          </div>
        </div>
      )}
    </div>
  )
}

function MessageBubble({
  message,
  agentName,
}: {
  message: MessageRow
  agentName: string
}) {
  if (message.role === 'system') {
    return (
      <p className="text-xs text-center text-muted py-1">
        {message.body} · {clockTime(message.createdAt)}
      </p>
    )
  }

  const inbound = message.role === 'user'
  const author =
    message.role === 'user'
      ? 'Customer'
      : message.role === 'human_agent'
        ? 'You'
        : agentName

  return (
    <div className={`flex ${inbound ? 'justify-start' : 'justify-end'}`}>
      <div
        className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm ${
          inbound
            ? 'bg-panel-2 rounded-bl-md'
            : message.role === 'human_agent'
              ? 'bg-panel-2 border border-line rounded-br-md'
              : 'bg-accent-soft text-accent-text rounded-br-md'
        }`}
      >
        <p className="text-[11px] font-semibold opacity-70 mb-0.5">{author}</p>
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p className="text-[11px] opacity-60 mt-1 flex items-center gap-1.5">
          {clockTime(message.createdAt)}
          {message.latencyMs ? (
            <span>· {(message.latencyMs / 1000).toFixed(1)}s</span>
          ) : null}
          {!inbound && message.status !== 'sent' ? (
            <span>· {message.status}</span>
          ) : null}
        </p>
        {message.error ? (
          <p className="text-[11px] text-danger mt-1">{message.error}</p>
        ) : null}
      </div>
    </div>
  )
}
