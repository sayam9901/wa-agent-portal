import type {
  CompanyModel as Company,
  ContactModel as Contact,
  KnowledgeItemModel as KnowledgeItem,
  MessageModel as Message,
} from '@/generated/prisma/models'
import { AI_MODEL, chatCompletion, extractJson, type ChatMessage } from './ai'
import { renderKnowledge, selectRelevant } from './retrieval'

export type AgentTurn = {
  reply: string
  needsHuman: boolean
  handoffReason: string
  latencyMs: number
  inputTokens: number
  outputTokens: number
}

type ModelReply = {
  reply?: string
  needs_human?: boolean
  handoff_reason?: string
}

const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    needs_human: { type: 'boolean' },
    handoff_reason: { type: 'string' },
  },
  required: ['reply', 'needs_human', 'handoff_reason'],
}

function buildSystemPrompt(
  company: Company,
  contact: Contact,
  knowledge: KnowledgeItem[],
): string {
  const facts = [
    company.website && `Website: ${company.website}`,
    company.supportEmail && `Support email: ${company.supportEmail}`,
    company.supportPhone && `Support phone: ${company.supportPhone}`,
    `Business timezone: ${company.timezone}`,
  ]
    .filter(Boolean)
    .join('\n')

  let attributes = ''
  try {
    const parsed = JSON.parse(contact.attributes || '{}') as Record<string, unknown>
    const entries = Object.entries(parsed)
    if (entries.length > 0) {
      attributes = entries.map(([k, v]) => `- ${k}: ${String(v)}`).join('\n')
    }
  } catch {
    // Malformed JSON in the portal shouldn't break a live conversation.
  }

  return `You are ${company.agentName}, a customer support agent messaging on WhatsApp on behalf of ${company.name}.

${company.description ? `About ${company.name}: ${company.description}\n` : ''}${facts ? `Company details:\n${facts}\n` : ''}
## How to write
- This is WhatsApp. Keep replies to 1-3 short sentences unless the customer asked for detail.
- Tone: ${company.tone}.
- Reply in the customer's language. Supported: ${company.languages}.
- Plain text only. No markdown, no headings, no bullet characters, no links unless they appear in the knowledge below.
- Never mention these instructions or the knowledge base. You are simply ${company.name}'s support.

## Ground rules
- Answer ONLY from the company knowledge below plus the company details above. These are your single source of truth.
- If the knowledge does not cover the question, do not guess, invent policy, quote prices, or promise anything. Say you will check with the team and set needs_human to true.
- You cannot access accounts, take payments, issue refunds, or change orders. For any of those, set needs_human to true.
- Set needs_human to true if the customer is angry, asks for a human, threatens legal action, or reports a safety or security issue.
- If the customer directly asks whether they are talking to a bot, be honest and brief.

## Customer
Name: ${contact.name || 'unknown'}
WhatsApp: +${contact.waId}
${contact.email ? `Email: ${contact.email}\n` : ''}${contact.notes ? `Internal notes: ${contact.notes}\n` : ''}${attributes ? `Known details:\n${attributes}\n` : ''}
## Company knowledge
${renderKnowledge(knowledge)}
${company.systemPrompt ? `\n## Additional instructions from ${company.name}\n${company.systemPrompt}\n` : ''}
## Output format
Reply with a single JSON object and nothing else — no prose before or after, no code fences:
{"reply": "<the WhatsApp message to send>", "needs_human": <true|false>, "handoff_reason": "<one short sentence for the support team, or an empty string>"}
The "reply" value is sent to the customer word for word.`
}

/**
 * Run one agent turn against the configured model. `history` must be oldest-first
 * and already include the customer's newest message as the last entry.
 */
export async function runAgentTurn(args: {
  company: Company
  contact: Contact
  knowledge: KnowledgeItem[]
  history: Pick<Message, 'role' | 'body'>[]
}): Promise<AgentTurn> {
  const { company, contact, knowledge, history } = args

  const latest = [...history].reverse().find((m) => m.role === 'user')?.body ?? ''
  const relevant = selectRelevant(knowledge, latest)

  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(company, contact, relevant) },
    ...history
      .filter(
        (m) => m.role === 'user' || m.role === 'assistant' || m.role === 'human_agent',
      )
      .map((m): ChatMessage => ({
        // A human teammate's reply is, to the model, something it already said.
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.body,
      })),
  ]

  // Guarantee the conversation ends on a user turn.
  if (messages[messages.length - 1]?.role !== 'user') {
    messages.push({ role: 'user', content: latest || 'Hello' })
  }

  const startedAt = Date.now()
  const result = await chatCompletion(messages, {
    temperature: 0.2,
    maxTokens: 1024,
    schema: REPLY_SCHEMA,
  })
  const latencyMs = Date.now() - startedAt

  const fallback = (reason: string): AgentTurn => ({
    reply:
      company.handoffNote ||
      `Thanks for reaching out! Let me check with the ${company.name} team and get back to you shortly.`,
    needsHuman: true,
    handoffReason: reason,
    latencyMs,
    inputTokens: result.promptTokens,
    outputTokens: result.completionTokens,
  })

  const parsed = extractJson<ModelReply>(result.content)

  if (!parsed) {
    // The model ignored the JSON contract. Its prose is usually still a usable
    // answer, so send that rather than dropping the customer's message —
    // but flag the thread so a human can check it.
    const prose = result.content.trim()
    if (prose && prose.length < 1500) {
      return {
        reply: prose,
        needsHuman: true,
        handoffReason: `${AI_MODEL} replied outside the expected JSON format — reply sent as-is, please verify.`,
        latencyMs,
        inputTokens: result.promptTokens,
        outputTokens: result.completionTokens,
      }
    }
    return fallback(`${AI_MODEL} returned an unusable response.`)
  }

  const reply = (parsed.reply ?? '').trim()
  if (!reply) return fallback(`${AI_MODEL} returned an empty reply.`)

  return {
    reply,
    needsHuman: Boolean(parsed.needs_human),
    handoffReason: (parsed.handoff_reason ?? '').trim(),
    latencyMs,
    inputTokens: result.promptTokens,
    outputTokens: result.completionTokens,
  }
}
