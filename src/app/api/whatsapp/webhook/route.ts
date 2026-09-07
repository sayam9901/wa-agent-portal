import { after } from 'next/server'
import type { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { emit } from '@/lib/events'
import { ensureConversation, handleInboundMessage } from '@/lib/conversation'
import {
  extractText,
  markRead,
  resolveChannel,
  verifySignature,
  type WebhookPayload,
} from '@/lib/whatsapp'

// Meta calls this once when you save the webhook URL in the Meta dashboard.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const mode = params.get('hub.mode')
  const token = params.get('hub.verify_token')
  const challenge = params.get('hub.challenge')

  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(challenge ?? '', { status: 200 })
  }
  return new Response('Forbidden', { status: 403 })
}

export async function POST(request: NextRequest) {
  // Signature is computed over the raw bytes — read the body as text, not JSON.
  const raw = await request.text()

  if (!verifySignature(raw, request.headers.get('x-hub-signature-256'))) {
    return new Response('Invalid signature', { status: 401 })
  }

  let payload: WebhookPayload
  try {
    payload = JSON.parse(raw)
  } catch {
    return new Response('Bad request', { status: 400 })
  }

  // Meta retries anything that isn't a fast 2xx, so acknowledge immediately and
  // run the model turn in `after()` once the response has been flushed.
  after(async () => {
    try {
      await processPayload(payload)
    } catch (err) {
      console.error('[webhook] processing failed', err)
    }
  })

  return new Response('EVENT_RECEIVED', { status: 200 })
}

async function processPayload(payload: WebhookPayload) {
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value
      if (!value) continue

      const phoneNumberId = value.metadata?.phone_number_id
      if (!phoneNumberId) continue

      // Route the message to whichever company owns this WhatsApp number.
      // Falls back to the single active company when you're testing with one
      // shared number from .env.
      const company =
        (await prisma.company.findUnique({
          where: { waPhoneNumberId: phoneNumberId },
        })) ??
        (process.env.WHATSAPP_PHONE_NUMBER_ID === phoneNumberId
          ? await prisma.company.findFirst({
              where: { isActive: true, waPhoneNumberId: null },
              orderBy: { createdAt: 'asc' },
            })
          : null)

      if (!company) {
        console.warn(
          `[webhook] no company mapped to phone_number_id ${phoneNumberId}; ignoring`,
        )
        continue
      }

      // Delivery/read receipts for messages we sent.
      for (const status of value.statuses ?? []) {
        if (!status.id || !status.status) continue
        const existing = await prisma.message.findUnique({
          where: { waMessageId: status.id },
        })
        if (!existing) continue
        await prisma.message.update({
          where: { id: existing.id },
          data: {
            status: status.status,
            error: status.errors?.[0]?.message ?? existing.error,
          },
        })
        emit({
          type: 'message',
          companyId: company.id,
          conversationId: existing.conversationId,
        })
      }

      for (const message of value.messages ?? []) {
        const profileName = value.contacts?.find((c) => c.wa_id === message.from)
          ?.profile?.name

        const { conversation } = await ensureConversation({
          companyId: company.id,
          waId: message.from,
          profileName,
        })

        const channel = resolveChannel({
          phoneNumberId: company.waPhoneNumberId,
          accessToken: company.waAccessToken,
        })
        if (channel) {
          await markRead({ ...channel, waMessageId: message.id })
        }

        const text = extractText(message)
        if (!text) {
          // Media, location, stickers — acknowledge rather than stay silent.
          await prisma.message.create({
            data: {
              conversationId: conversation.id,
              role: 'user',
              body: `[unsupported message type: ${message.type}]`,
              waMessageId: message.id,
              status: 'delivered',
            },
          })
          await prisma.conversation.update({
            where: { id: conversation.id },
            data: {
              lastMessageAt: new Date(),
              status: 'needs_human',
              handoffReason: `Customer sent a ${message.type} message, which the agent cannot read.`,
            },
          })
          emit({
            type: 'message',
            companyId: company.id,
            conversationId: conversation.id,
          })
          continue
        }

        await handleInboundMessage({
          conversationId: conversation.id,
          body: text,
          waMessageId: message.id,
        })
      }
    }
  }
}
