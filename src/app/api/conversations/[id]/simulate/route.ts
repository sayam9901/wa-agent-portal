import type { NextRequest } from 'next/server'
import { denyUnlessConversation } from '@/lib/auth'
import { handleInboundMessage } from '@/lib/conversation'
import { jsonError, outboundMessageSchema } from '@/lib/validation'

/**
 * Pretend the customer just sent `body` over WhatsApp: runs the full agent turn
 * so you can test a company's knowledge base before wiring up a real number.
 * The reply is still pushed to WhatsApp if a channel is configured.
 */
export async function POST(
  request: NextRequest,
  ctx: RouteContext<'/api/conversations/[id]/simulate'>,
) {
  try {
    const { id } = await ctx.params
    const denied = await denyUnlessConversation(id)
    if (denied) return denied
    const { body } = outboundMessageSchema.parse(await request.json())
    const result = await handleInboundMessage({ conversationId: id, body })
    return Response.json(result)
  } catch (error) {
    return jsonError(error, 500)
  }
}
