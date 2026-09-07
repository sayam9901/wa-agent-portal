/**
 * Google AI Studio (Gemini / Gemma) chat client.
 *
 * AI Studio exposes an OpenAI-compatible /chat/completions endpoint, so this is
 * a thin fetch wrapper — same approach and same credentials as the AgentFoss
 * project. Set AI_PROVIDER=aistudio (default) with AISTUDIO_API_KEY.
 */

const BASE_URL = (
  process.env.AISTUDIO_BASE_URL ||
  'https://generativelanguage.googleapis.com/v1beta/openai'
).replace(/\/+$/, '')

export const AI_MODEL = process.env.AISTUDIO_MODEL || 'gemma-4-31b-it'

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type ChatResult = {
  content: string
  promptTokens: number
  completionTokens: number
}

export class AIError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'AIError'
  }
}

/**
 * One chat completion. Retries 5xx twice — Gemini's OpenAI-compat layer
 * occasionally hiccups and the same request succeeds on re-sample.
 */
export async function chatCompletion(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number } = {},
  attempt = 0,
): Promise<ChatResult> {
  const apiKey = process.env.AISTUDIO_API_KEY
  if (!apiKey) {
    throw new AIError(
      'AISTUDIO_API_KEY is not set. Add your Google AI Studio key to .env (get one at https://aistudio.google.com/apikey).',
    )
  }

  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: AI_MODEL,
      messages,
      temperature: opts.temperature ?? 0.2,
      ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    if (response.status >= 500 && attempt < 2) {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
      return chatCompletion(messages, opts, attempt + 1)
    }
    throw new AIError(
      `AI Studio error ${response.status}: ${text.slice(0, 400)}`,
      response.status,
    )
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
    usage?: { prompt_tokens?: number; completion_tokens?: number }
  }

  return {
    content: data.choices?.[0]?.message?.content ?? '',
    promptTokens: data.usage?.prompt_tokens ?? 0,
    completionTokens: data.usage?.completion_tokens ?? 0,
  }
}

/**
 * Pull a JSON object out of a model reply.
 *
 * Gemma/Gemini often wrap JSON in ```json fences or add a sentence around it,
 * and `response_format` support varies by model on AI Studio — so we ask for
 * JSON in the prompt and parse tolerantly here rather than depending on a
 * server-side guarantee.
 */
export function extractJson<T>(raw: string): T | null {
  if (!raw) return null

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidates = [
    fenced?.[1],
    raw,
    // Fall back to the outermost {...} span.
    raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1),
  ]

  for (const candidate of candidates) {
    const text = candidate?.trim()
    if (!text || !text.startsWith('{')) continue
    try {
      return JSON.parse(text) as T
    } catch {
      // Try the next candidate.
    }
  }
  return null
}
