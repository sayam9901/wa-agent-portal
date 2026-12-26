import { z } from 'zod'

export const KNOWLEDGE_CATEGORIES = [
  'faq',
  'product',
  'pricing',
  'policy',
  'hours',
  'contact',
  'other',
] as const

const optionalText = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((v) => (v ? v : null))

export const companyCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  description: optionalText,
  website: optionalText,
  supportEmail: optionalText,
  supportPhone: optionalText,
  timezone: z.string().trim().max(64).default('UTC'),
  agentName: z.string().trim().min(1).max(60).default('Assistant'),
  tone: z.string().trim().min(1).max(200).default('friendly, concise, professional'),
  languages: z.string().trim().min(1).max(200).default('English'),
  systemPrompt: z.string().trim().max(8000).optional().transform((v) => (v ? v : null)),
  greeting: optionalText,
  handoffNote: optionalText,
  isActive: z.boolean().default(true),
  waPhoneNumberId: optionalText,
  waDisplayNumber: optionalText,
  waAccessToken: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : null)),
})

export const knowledgeCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  body: z.string().trim().min(1, 'Content is required').max(20_000),
  category: z.enum(KNOWLEDGE_CATEGORIES).default('other'),
  tags: z.string().trim().max(300).default(''),
  priority: z.coerce.number().int().min(0).max(10).default(0),
  isActive: z.boolean().default(true),
})

export const contactCreateSchema = z.object({
  waId: z
    .string()
    .trim()
    .min(6, 'Enter a full number including country code')
    .max(24)
    .transform((v) => v.replace(/[^\d]/g, ''))
    .refine((v) => v.length >= 8, 'Number looks too short — include the country code'),
  name: optionalText,
  email: optionalText,
  notes: optionalText,
  attributes: z
    .string()
    .trim()
    .default('{}')
    .refine((v) => {
      if (!v) return true
      try {
        const parsed = JSON.parse(v)
        return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      } catch {
        return false
      }
    }, 'Must be a JSON object, e.g. {"plan":"pro"}'),
  sendGreeting: z.boolean().default(false),
})

export const outboundMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(4000),
})

export const conversationUpdateSchema = z.object({
  status: z.enum(['open', 'needs_human', 'closed']).optional(),
  botPaused: z.boolean().optional(),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required').max(200),
  password: z.string().min(1, 'Password is required').max(200),
})

export const clientLoginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email')),
  password: z.string().min(10, 'Use at least 10 characters').max(200),
})

/**
 * Parse a partial update, keeping only the fields the caller actually sent.
 * The create schemas have defaults, which would otherwise overwrite stored
 * values whenever a field is left out.
 */
export function parseUpdate<S extends z.ZodType<object>>(
  schema: S,
  raw: unknown,
): Partial<z.output<S>> {
  const parsed = schema.parse(raw)
  const sent = new Set(Object.keys(raw as object))
  return Object.fromEntries(
    Object.entries(parsed).filter(([key]) => sent.has(key)),
  ) as Partial<z.output<S>>
}

/** URL-safe unique-ish slug from a display name. */
export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return base || `company-${Math.random().toString(36).slice(2, 8)}`
}

export function jsonError(error: unknown, status = 400) {
  if (error instanceof z.ZodError) {
    return Response.json(
      {
        error: 'Validation failed',
        issues: error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      },
      { status: 422 },
    )
  }
  const message = error instanceof Error ? error.message : 'Something went wrong'
  return Response.json({ error: message }, { status })
}
