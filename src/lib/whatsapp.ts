import { createHmac, timingSafeEqual } from 'node:crypto'

const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || 'v27.0'

/** Digits-only E.164, the form the Cloud API expects and reports. */
export function normalizeWaId(input: string): string {
  return input.replace(/[^\d]/g, '')
}

export class WhatsAppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message)
    this.name = 'WhatsAppError'
  }
}

type Channel = {
  phoneNumberId: string | null
  accessToken: string | null
}

/**
 * Resolve a company's channel, falling back to the shared env credentials so a
 * single test number can serve every company while you're setting things up.
 */
export function resolveChannel(company: Channel): {
  phoneNumberId: string
  accessToken: string
} | null {
  const phoneNumberId =
    company.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID || ''
  const accessToken =
    company.accessToken || process.env.WHATSAPP_ACCESS_TOKEN || ''
  if (!phoneNumberId || !accessToken) return null
  return { phoneNumberId, accessToken }
}

/** Send a plain text message. Returns the WhatsApp message id. */
export async function sendText(opts: {
  phoneNumberId: string
  accessToken: string
  to: string
  body: string
  previewUrl?: boolean
}): Promise<string> {
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${opts.phoneNumberId}/messages`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: normalizeWaId(opts.to),
      type: 'text',
      text: { preview_url: opts.previewUrl ?? false, body: opts.body },
    }),
  })

  const json = (await res.json().catch(() => ({}))) as {
    messages?: { id: string }[]
    error?: { message?: string }
  }

  if (!res.ok) {
    throw new WhatsAppError(
      json.error?.message ?? `WhatsApp send failed (${res.status})`,
      res.status,
      json,
    )
  }
  return json.messages?.[0]?.id ?? ''
}

/** Mark an inbound message as read so the user sees the blue ticks. */
export async function markRead(opts: {
  phoneNumberId: string
  accessToken: string
  waMessageId: string
}): Promise<void> {
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${opts.phoneNumberId}/messages`
  await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: opts.waMessageId,
    }),
  }).catch(() => {
    // Read receipts are cosmetic — never fail a turn over one.
  })
}

/**
 * Verify Meta's `X-Hub-Signature-256` header against the raw body.
 * Returns true when no app secret is configured (local dev without one).
 */
export function verifySignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET
  if (!secret) return true
  if (!header?.startsWith('sha256=')) return false

  const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
  const received = header.slice('sha256='.length)
  if (expected.length !== received.length) return false
  return timingSafeEqual(Buffer.from(expected), Buffer.from(received))
}

// ---------------------------------------------------------------------------
// Webhook payload shapes (only the fields we consume)
// ---------------------------------------------------------------------------

export type InboundMessage = {
  from: string
  id: string
  timestamp: string
  type: string
  text?: { body: string }
  button?: { text?: string }
  interactive?: {
    button_reply?: { title?: string }
    list_reply?: { title?: string }
  }
}

export type WebhookPayload = {
  object?: string
  entry?: {
    id?: string
    changes?: {
      field?: string
      value?: {
        metadata?: { phone_number_id?: string; display_phone_number?: string }
        contacts?: { wa_id?: string; profile?: { name?: string } }[]
        messages?: InboundMessage[]
        statuses?: {
          id?: string
          status?: string
          errors?: { title?: string; message?: string }[]
        }[]
      }
    }[]
  }[]
}

/** Pull readable text out of whichever message variant arrived. */
export function extractText(message: InboundMessage): string | null {
  if (message.type === 'text') return message.text?.body?.trim() || null
  if (message.type === 'button') return message.button?.text?.trim() || null
  if (message.type === 'interactive') {
    const title =
      message.interactive?.button_reply?.title ??
      message.interactive?.list_reply?.title
    return title?.trim() || null
  }
  return null
}
