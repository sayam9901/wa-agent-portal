/**
 * Tiny in-process pub/sub that powers the portal's live inbox over SSE.
 *
 * Single-node only. On a multi-instance deploy, replace the emit/subscribe pair
 * with Redis pub/sub (or Postgres LISTEN/NOTIFY) — the call sites don't change.
 */

export type PortalEvent =
  | { type: 'message'; companyId: string; conversationId: string }
  | { type: 'conversation'; companyId: string; conversationId: string }

type Listener = (event: PortalEvent) => void

const globalForEvents = globalThis as unknown as { waListeners?: Set<Listener> }
const listeners: Set<Listener> = (globalForEvents.waListeners ??= new Set())

export function emit(event: PortalEvent): void {
  for (const listener of listeners) {
    try {
      listener(event)
    } catch {
      // A broken SSE connection must not break the message pipeline.
    }
  }
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
