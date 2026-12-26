'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/client-api'
import { Icon } from '@/components/icons'
import { Avatar, ChatStatus } from '@/components/ui'
import { clockTime, prettyNumber, relativeTime } from '@/lib/format'

type Stamp = string | Date

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'needs_human', label: 'Needs a person' },
  { id: 'closed', label: 'Closed' },
] as const
type Filter = (typeof FILTERS)[number]['id']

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
  openChat,
}: {
  companyId: string
  initialConversations: ConversationRow[]
  initialDetail: ConversationDetail | null
  /** On phones, start in the chat instead of the list. */
  openChat: boolean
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
  const [chatOpen, setChatOpen] = useState(openChat)
  const [filter, setFilter] = useState<Filter>('all')
  const [mode, setMode] = useState<'reply' | 'test'>('reply')
  const [thinking, setThinking] = useState(false)
  const transcriptRef = useRef<HTMLDivElement>(null)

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
    setChatOpen(true)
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
    const el = transcriptRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [detail?.id, detail?.messages.length, thinking])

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
    setThinking(true)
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
      setThinking(false)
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

  const visible =
    filter === 'all'
      ? conversations
      : conversations.filter((c) => c.status === filter)
  const waiting = conversations.filter((c) => c.status === 'needs_human').length

  return (
    <div className="h-full bg-panel lg:grid lg:grid-cols-[22rem_minmax(0,1fr)]">
      <section
        aria-label="Chats"
        className={`h-full min-h-0 flex-col border-r border-line lg:flex ${
          chatOpen ? 'hidden' : 'flex'
        }`}
      >
        <div className="px-4 pt-4">
          <div className="flex items-baseline justify-between">
            <h1 className="text-xl font-semibold">Inbox</h1>
            {live ? null : <span className="text-sm text-muted">Reconnecting…</span>}
          </div>
          <div className="flex gap-4 mt-2 border-b border-line -mx-4 px-4">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
                className={`py-2 -mb-px border-b-2 cursor-pointer whitespace-nowrap ${
                  filter === item.id
                    ? 'border-accent font-medium'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {item.label}
                {item.id === 'needs_human' && waiting > 0 ? ` (${waiting})` : ''}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="p-4 text-muted">
            {conversations.length === 0
              ? 'No chats yet. They appear here when a customer writes in.'
              : 'No chats here.'}
          </p>
        ) : (
          <ul className="flex-1 min-h-0 overflow-y-auto divide-y divide-line">
            {visible.map((conversation) => {
              const active = conversation.id === selectedId
              const last = conversation.messages[0]
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => select(conversation.id)}
                    className={`w-full text-left flex gap-3 px-4 py-3 cursor-pointer -outline-offset-2 ${
                      active ? 'lg:bg-accent-soft' : 'hover:bg-panel-2'
                    }`}
                  >
                    <Avatar
                      name={conversation.contact.name}
                      waId={conversation.contact.waId}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="font-medium truncate flex-1">
                          {conversation.contact.name ||
                            prettyNumber(conversation.contact.waId)}
                        </span>
                        <span className="text-sm text-muted shrink-0">
                          {relativeTime(conversation.lastMessageAt)}
                        </span>
                      </span>
                      <span className="block text-muted truncate">
                        {last ? last.body : 'No messages yet'}
                      </span>
                      <ChatStatus
                        status={conversation.status}
                        botPaused={conversation.botPaused}
                      />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {!detail ? (
        <p className="hidden lg:grid place-items-center bg-bg text-muted">
          Choose a chat to read it.
        </p>
      ) : (
        <section
          aria-label="Chat"
          className={`h-full min-h-0 flex-col lg:flex ${chatOpen ? 'flex' : 'hidden'}`}
        >
          <header className="px-4 lg:px-6 py-3 border-b border-line flex items-center gap-x-3 gap-y-2 flex-wrap">
            <button
              type="button"
              aria-label="Back to chats"
              onClick={() => setChatOpen(false)}
              className="lg:hidden p-2 -ml-2 cursor-pointer"
            >
              <Icon name="back" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold truncate">
                {detail.contact.name || prettyNumber(detail.contact.waId)}
              </h2>
              <p className="text-sm text-muted truncate">
                {prettyNumber(detail.contact.waId)}
                {detail.contact.email ? `, ${detail.contact.email}` : ''}
              </p>
            </div>
            <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
              {detail.botPaused ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => patchConversation({ botPaused: false, status: 'open' })}
                >
                  Hand back to {detail.company.agentName}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => patchConversation({ botPaused: true })}
                >
                  Take over
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  patchConversation({
                    status: detail.status === 'closed' ? 'open' : 'closed',
                  })
                }
              >
                {detail.status === 'closed' ? 'Reopen chat' : 'Close chat'}
              </button>
            </div>
          </header>

          {detail.handoffReason ? (
            <p className="px-4 lg:px-6 py-2.5 bg-warn-soft text-warn">
              <strong className="font-semibold">Needs a person:</strong>{' '}
              {detail.handoffReason}
            </p>
          ) : null}

          <div
            ref={transcriptRef}
            className="flex-1 min-h-0 overflow-y-auto bg-bg px-4 lg:px-6 py-5 space-y-3"
          >
            {detail.messages.length === 0 ? (
              <p className="text-muted">
                No messages yet. Try a question under &ldquo;Test{' '}
                {detail.company.agentName}&rdquo; below.
              </p>
            ) : (
              detail.messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  agentName={detail.company.agentName}
                />
              ))
            )}
            {thinking ? (
              <p role="status" className="text-right text-muted">
                {detail.company.agentName} is writing…
              </p>
            ) : null}
          </div>

          <div className="border-t border-line px-4 lg:px-6 pt-1 pb-4">
            <div className="flex gap-4 mb-3">
              {(['reply', 'test'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={mode === id}
                  onClick={() => setMode(id)}
                  className={`py-2 border-b-2 cursor-pointer ${
                    mode === id
                      ? 'border-accent font-medium'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {id === 'reply' ? 'Reply' : `Test ${detail.company.agentName}`}
                </button>
              ))}
            </div>

            {mode === 'reply' ? (
              <form onSubmit={sendReply}>
                <div className="flex items-end gap-2">
                  <textarea
                    aria-label="Your reply"
                    className="field !min-h-11 h-11"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write to the customer"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        void sendReply(e)
                      }
                    }}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary min-h-11"
                    disabled={busy || !draft.trim()}
                  >
                    Send
                  </button>
                </div>
                <p className="hint">
                  {detail.botPaused
                    ? `${detail.company.agentName} stays quiet until you hand the chat back.`
                    : `${detail.company.agentName} stops answering this chat once you reply.`}
                </p>
              </form>
            ) : (
              <form onSubmit={simulate}>
                <div className="flex items-end gap-2">
                  <input
                    aria-label="Test question"
                    className="field h-11"
                    value={simulated}
                    onChange={(e) => setSimulated(e.target.value)}
                    placeholder="Ask something a customer would ask"
                  />
                  <button
                    type="submit"
                    className="btn btn-primary min-h-11"
                    disabled={busy || !simulated.trim()}
                  >
                    Ask
                  </button>
                </div>
                <p className="hint">
                  {detail.botPaused
                    ? `Hand the chat back first, or ${detail.company.agentName} won't answer.`
                    : 'Adds the question to this chat. If WhatsApp is connected, the answer is sent to this number.'}
                </p>
              </form>
            )}

            {error ? (
              <p role="alert" className="text-danger mt-2">
                {error}
              </p>
            ) : null}
          </div>
        </section>
      )}
    </div>
  )
}

const DELIVERY: Record<string, string> = {
  queued: 'Sending',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Not sent',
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
      <p className="text-sm text-center text-muted py-1">
        {message.body}, {clockTime(message.createdAt)}
      </p>
    )
  }

  const inbound = message.role === 'user'
  const team = message.role === 'human_agent'
  const delivery = inbound ? undefined : DELIVERY[message.status]

  return (
    <div className={`flex flex-col ${inbound ? 'items-start' : 'items-end'}`}>
      <div
        className={`max-w-[min(85%,36rem)] rounded-lg px-3.5 py-2 ${
          inbound
            ? 'bg-panel border border-line'
            : team
              ? 'bg-[#fbdf9d]'
              : 'bg-[#d5e0f8]'
        }`}
      >
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
      </div>
      <p className="text-sm text-muted mt-0.5 px-1">
        {inbound ? 'Customer' : team ? 'Your team' : agentName},{' '}
        {clockTime(message.createdAt)}
        {delivery && message.status !== 'failed' ? `, ${delivery.toLowerCase()}` : ''}
      </p>
      {message.error ? (
        <p className="text-sm text-danger px-1 max-w-[min(85%,36rem)]">
          Not sent: {message.error}
        </p>
      ) : null}
    </div>
  )
}
