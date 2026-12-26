import type { NextRequest } from 'next/server'
import { denyUnlessCompany } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { deliverMessage, ensureConversation } from '@/lib/conversation'
import { contactCreateSchema, jsonError } from '@/lib/validation'

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]/contacts'>,
) {
  const { id } = await ctx.params
  const denied = await denyUnlessCompany(id)
  if (denied) return denied
  const contacts = await prisma.contact.findMany({
    where: { companyId: id },
    orderBy: { createdAt: 'desc' },
    include: {
      conversations: {
        select: { id: true, status: true, lastMessageAt: true },
        take: 1,
      },
    },
  })
  return Response.json({ contacts })
}

/**
 * Add an end user's WhatsApp number. Optionally opens the conversation by
 * sending the company's greeting, which is the "feed a number and let the bot
 * talk to them" flow from the portal.
 */
export async function POST(
  request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]/contacts'>,
) {
  try {
    const { id } = await ctx.params
    const denied = await denyUnlessCompany(id)
    if (denied) return denied
    const input = contactCreateSchema.parse(await request.json())

    const company = await prisma.company.findUnique({ where: { id } })
    if (!company) {
      return Response.json({ error: 'Company not found' }, { status: 404 })
    }

    const { contact, conversation } = await ensureConversation({
      companyId: id,
      waId: input.waId,
      profileName: input.name ?? undefined,
    })

    const updated = await prisma.contact.update({
      where: { id: contact.id },
      data: {
        name: input.name,
        email: input.email,
        notes: input.notes,
        attributes: input.attributes || '{}',
      },
    })

    let greeting: { status: string; error: string | null } | null = null
    if (input.sendGreeting) {
      const body =
        company.greeting?.trim() ||
        `Hi${input.name ? ` ${input.name}` : ''}! This is ${company.agentName} from ${company.name}. How can I help you today?`
      const message = await deliverMessage({
        conversationId: conversation.id,
        body,
        // The greeting is the bot opening the conversation, so it must not
        // pause the bot the way a human teammate's reply does.
        role: 'assistant',
      })
      greeting = { status: message.status, error: message.error }
    }

    return Response.json(
      { contact: updated, conversationId: conversation.id, greeting },
      { status: 201 },
    )
  } catch (error) {
    return jsonError(error)
  }
}
