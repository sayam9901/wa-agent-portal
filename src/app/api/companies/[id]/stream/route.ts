import type { NextRequest } from 'next/server'
import { denyUnlessCompany } from '@/lib/auth'
import { subscribe } from '@/lib/events'

/**
 * Server-Sent Events feed of activity for one company. The portal inbox
 * subscribes and re-fetches the affected thread, so an incoming WhatsApp
 * message shows up without polling.
 */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]/stream'>,
) {
  const { id: companyId } = await ctx.params
  const denied = await denyUnlessCompany(companyId)
  if (denied) return denied
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    start(controller) {
      let closed = false
      const send = (data: string) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(data))
        } catch {
          closed = true
        }
      }

      send(': connected\n\n')

      const unsubscribe = subscribe((event) => {
        if (event.companyId !== companyId) return
        send(`data: ${JSON.stringify(event)}\n\n`)
      })

      // Comment frames keep proxies from closing an idle connection.
      const heartbeat = setInterval(() => send(': ping\n\n'), 25_000)

      const cleanup = () => {
        if (closed) return
        closed = true
        clearInterval(heartbeat)
        unsubscribe()
        try {
          controller.close()
        } catch {
          // Already closed by the runtime.
        }
      }

      request.signal.addEventListener('abort', cleanup)
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
