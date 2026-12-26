import type { NextRequest } from 'next/server'
import { denyUnlessConversation } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { emit } from '@/lib/events'
import { conversationUpdateSchema, jsonError } from '@/lib/validation'

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<'/api/conversations/[id]'>,
) {
  const { id } = await ctx.params
  const denied = await denyUnlessConversation(id)
  if (denied) return denied
  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      contact: true,
      company: { select: { id: true, name: true, agentName: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  })
  if (!conversation) {
    return Response.json({ error: 'Conversation not found' }, { status: 404 })
  }
  return Response.json({ conversation })
}

/** Resume the bot, mark handled, or close the thread. */
export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<'/api/conversations/[id]'>,
) {
  try {
    const { id } = await ctx.params
    const denied = await denyUnlessConversation(id)
    if (denied) return denied
    const input = conversationUpdateSchema.parse(await request.json())

    const conversation = await prisma.conversation.update({
      where: { id },
      data: {
        ...input,
        // Handing back to the bot clears the handoff flag too.
        ...(input.botPaused === false ? { handoffReason: null } : {}),
      },
    })

    emit({
      type: 'conversation',
      companyId: conversation.companyId,
      conversationId: conversation.id,
    })
    return Response.json({ conversation })
  } catch (error) {
    return jsonError(error)
  }
}
