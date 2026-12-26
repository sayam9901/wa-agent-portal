/**
 * Chat client for the agent. Two providers, chosen with AI_PROVIDER:
 *   ollama (default) - a model running on your own machine, no per-message cost
 *   aistudio         - Google AI Studio, through its OpenAI-compatible endpoint
 */

const PROVIDER = process.env.AI_PROVIDER || 'ollama'

const OLLAMA_BASE_URL = (
  process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434'
).replace(/\/+$/, '')

const BASE_URL = (
  process.env.AISTUDIO_BASE_URL ||
  'https://generativelanguage.googleapis.com/v1beta/openai'
).replace(/\/+$/, '')

export const AI_MODEL =
  PROVIDER === 'ollama'
    ? process.env.OLLAMA_MODEL || 'qwen3.5:9b'
    : process.env.AISTUDIO_MODEL || 'gemma-4-31b-it'

type ChatOptions = {
  temperature?: number
  maxTokens?: number
  /** JSON schema for the reply. Enforced by Ollama; AI Studio relies on the prompt. */
  schema?: object
}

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

export async function chatCompletion(
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<ChatResult> {
  if (PROVIDER === 'ollama') return ollamaCompletion(messages, opts)
  if (PROVIDER === 'aistudio') return aiStudioCompletion(messages, opts)
  throw new AIError(`Unknown AI_PROVIDER "${PROVIDER}". Use "ollama" or "aistudio".`)
}

/**
 * Uses Ollama's native API rather than its OpenAI-compatible one, because only
 * the native one can set the context size. The default can be too small for a
 * knowledge base plus chat history, and Ollama drops the overflow silently.
 */
async function ollamaCompletion(
  messages: ChatMessage[],
  opts: ChatOptions,
): Promise<ChatResult> {
  let response: Response
  try {
    response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({
        model: AI_MODEL,
        messages,
        stream: false,
        think: false,
        keep_alive: '30m',
        ...(opts.schema ? { format: opts.schema } : {}),
        options: {
          num_ctx: Number(process.env.OLLAMA_NUM_CTX) || 8192,
          temperature: opts.temperature ?? 0.2,
          ...(opts.maxTokens ? { num_predict: opts.maxTokens } : {}),
        },
      }),
    })
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new AIError(`${AI_MODEL} took longer than 3 minutes to reply.`)
    }
    throw new AIError(
      `Cannot reach Ollama at ${OLLAMA_BASE_URL}. Start it with: brew services start ollama`,
    )
  }

  if (!response.ok) {
    const text = await response.text()
    throw new AIError(
      response.status === 404
        ? `Model ${AI_MODEL} is not downloaded. Run: ollama pull ${AI_MODEL}`
        : `Ollama error ${response.status}: ${text.slice(0, 400)}`,
      response.status,
    )
  }

  const data = (await response.json()) as {
    message?: { content?: string }
    prompt_eval_count?: number
    eval_count?: number
  }
  return {
    content: data.message?.content ?? '',
    promptTokens: data.prompt_eval_count ?? 0,
    completionTokens: data.eval_count ?? 0,
  }
}

/**
 * One AI Studio completion. Retries 5xx twice — Gemini's OpenAI-compat layer
 * occasionally hiccups and the same request succeeds on re-sample.
 */
async function aiStudioCompletion(
  messages: ChatMessage[],
  opts: ChatOptions,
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
      return aiStudioCompletion(messages, opts, attempt + 1)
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
