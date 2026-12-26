import type { NextRequest } from 'next/server'
import { denyUnlessConversation } from '@/lib/auth'
import { deliverMessage } from '@/lib/conversation'
import { jsonError, outboundMessageSchema } from '@/lib/validation'

/** A human teammate replying from the portal. Pauses the bot for this thread. */
export async function POST(
  request: NextRequest,
  ctx: RouteContext<'/api/conversations/[id]/messages'>,
) {
  try {
    const { id } = await ctx.params
    const denied = await denyUnlessConversation(id)
    if (denied) return denied
    const { body } = outboundMessageSchema.parse(await request.json())
    const message = await deliverMessage({
      conversationId: id,
      body,
      role: 'human_agent',
    })
    return Response.json({ message }, { status: 201 })
  } catch (error) {
    return jsonError(error)
  }
}
