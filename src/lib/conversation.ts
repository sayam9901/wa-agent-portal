import { prisma } from './db'
import { emit } from './events'
import { runAgentTurn } from './agent'
import { normalizeWaId, resolveChannel, sendText, WhatsAppError } from './whatsapp'

const HISTORY_TURNS = 30

/** Find-or-create the contact + conversation pair for an inbound number. */
export async function ensureConversation(args: {
  companyId: string
  waId: string
  profileName?: string
}) {
  const waId = normalizeWaId(args.waId)

  const contact = await prisma.contact.upsert({
    where: { companyId_waId: { companyId: args.companyId, waId } },
    update: args.profileName ? { name: args.profileName } : {},
    create: {
      companyId: args.companyId,
      waId,
      name: args.profileName ?? null,
    },
  })

  const conversation = await prisma.conversation.upsert({
    where: {
      companyId_contactId: { companyId: args.companyId, contactId: contact.id },
    },
    update: {},
    create: { companyId: args.companyId, contactId: contact.id },
  })

  return { contact, conversation }
}

/**
 * Deliver one outbound message: hit the Cloud API, then persist it.
 * `role` distinguishes the bot from a human teammate replying in the portal.
 */
export async function deliverMessage(args: {
  conversationId: string
  body: string
  role: 'assistant' | 'human_agent'
}) {
  const conversation = await prisma.conversation.findUniqueOrThrow({
    where: { id: args.conversationId },
    include: { company: true, contact: true },
  })

  const channel = resolveChannel({
    phoneNumberId: conversation.company.waPhoneNumberId,
    accessToken: conversation.company.waAccessToken,
  })

  let waMessageId: string | null = null
  let status = 'sent'
  let error: string | null = null

  if (!channel) {
    status = 'failed'
    error =
      'No WhatsApp channel configured. Add a Phone number ID + access token on the company settings page.'
  } else {
    try {
      waMessageId =
        (await sendText({
          ...channel,
          to: conversation.contact.waId,
          body: args.body,
        })) || null
    } catch (err) {
      status = 'failed'
      error =
        err instanceof WhatsAppError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unknown send failure'
    }
  }

  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: args.role,
      body: args.body,
      waMessageId,
      status,
      error,
    },
  })

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      lastMessageAt: new Date(),
      // A human stepping in pauses the bot until it's explicitly resumed.
      ...(args.role === 'human_agent'
        ? { botPaused: true, status: 'open', handoffReason: null }
        : {}),
    },
  })

  emit({
    type: 'message',
    companyId: conversation.companyId,
    conversationId: conversation.id,
  })

  return message
}

/**
 * The full inbound turn: record what the customer said, ask the model, send the
 * reply. Called from the webhook (after the 200 has already gone back to Meta)
 * and from the portal's "simulate" tester.
 */
export async function handleInboundMessage(args: {
  conversationId: string
  body: string
  waMessageId?: string | null
}): Promise<{ skipped?: string; reply?: string }> {
  const conversation = await prisma.conversation.findUniqueOrThrow({
    where: { id: args.conversationId },
    include: { company: true, contact: true },
  })

  // Webhook retries repeat the same message id — never answer twice.
  if (args.waMessageId) {
    const seen = await prisma.message.findUnique({
      where: { waMessageId: args.waMessageId },
    })
    if (seen) return { skipped: 'duplicate' }
  }

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: 'user',
      body: args.body,
      waMessageId: args.waMessageId ?? null,
      status: 'delivered',
    },
  })
  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { lastMessageAt: new Date() },
  })
  emit({
    type: 'message',
    companyId: conversation.companyId,
    conversationId: conversation.id,
  })

  if (!conversation.company.isActive) return { skipped: 'company_inactive' }
  if (conversation.botPaused) return { skipped: 'bot_paused' }

  const [knowledge, history] = await Promise.all([
    prisma.knowledgeItem.findMany({
      where: { companyId: conversation.companyId, isActive: true },
    }),
    prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_TURNS,
      select: { role: true, body: true },
    }),
  ])

  let turn
  try {
    turn = await runAgentTurn({
      company: conversation.company,
      contact: conversation.contact,
      knowledge,
      history: history.reverse(),
    })
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Unknown agent error'
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'system',
        body: `Agent error: ${reason}`,
        status: 'failed',
        error: reason,
      },
    })
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { status: 'needs_human', handoffReason: `Agent error: ${reason}` },
    })
    emit({
      type: 'conversation',
      companyId: conversation.companyId,
      conversationId: conversation.id,
    })
    return { skipped: 'agent_error' }
  }

  await deliverMessage({
    conversationId: conversation.id,
    body: turn.reply,
    role: 'assistant',
  })

  // Attach telemetry to the message we just stored.
  const last = await prisma.message.findFirst({
    where: { conversationId: conversation.id, role: 'assistant' },
    orderBy: { createdAt: 'desc' },
  })
  if (last) {
    await prisma.message.update({
      where: { id: last.id },
      data: {
        latencyMs: turn.latencyMs,
        inputTokens: turn.inputTokens,
        outputTokens: turn.outputTokens,
      },
    })
  }

  if (turn.needsHuman) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        status: 'needs_human',
        handoffReason: turn.handoffReason || 'Agent requested human help.',
      },
    })
    emit({
      type: 'conversation',
      companyId: conversation.companyId,
      conversationId: conversation.id,
    })
  }

  return { reply: turn.reply }
}
