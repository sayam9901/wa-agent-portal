import type { KnowledgeItemModel as KnowledgeItem } from '@/generated/prisma/models'

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'can', 'do', 'does',
  'for', 'from', 'get', 'had', 'has', 'have', 'how', 'i', 'if', 'in', 'is',
  'it', 'me', 'my', 'no', 'not', 'of', 'on', 'or', 'so', 'that', 'the', 'their',
  'them', 'then', 'there', 'they', 'this', 'to', 'up', 'was', 'we', 'were',
  'what', 'when', 'where', 'which', 'who', 'will', 'with', 'would', 'you',
  'your', 'please', 'hi', 'hello', 'hey', 'thanks', 'thank',
])

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t))
}

/**
 * Lexical BM25-ish scoring over a company's knowledge base.
 *
 * Deliberately dependency-free and in-process: a company's knowledge base is
 * tens-to-hundreds of short documents, so scoring them all is microseconds and
 * costs no extra network round trip on the hot path of a WhatsApp reply. Swap
 * this for pgvector + embeddings if a tenant's base grows past a few thousand
 * items.
 */
export function selectRelevant(
  items: KnowledgeItem[],
  query: string,
  opts: { limit?: number; maxChars?: number } = {},
): KnowledgeItem[] {
  const limit = opts.limit ?? 8
  const maxChars = opts.maxChars ?? 12_000

  const active = items.filter((i) => i.isActive)
  const queryTerms = tokenize(query)

  // Pinned items (priority > 0) always go in, highest first — but never more
  // than half the budget. A company that pins ten entries would otherwise leave
  // no room for the entry that actually answers the question; anything beyond
  // the cap falls through and competes on relevance like everything else.
  const pinned = active
    .filter((i) => i.priority > 0)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, Math.max(1, Math.ceil(limit / 2)))
  const pinnedIds = new Set(pinned.map((i) => i.id))

  const docFreq = new Map<string, number>()
  const termsPerItem = new Map<string, Set<string>>()
  for (const item of active) {
    const terms = new Set(
      tokenize(`${item.title} ${item.tags} ${item.category} ${item.body}`),
    )
    termsPerItem.set(item.id, terms)
    for (const term of terms) docFreq.set(term, (docFreq.get(term) ?? 0) + 1)
  }

  const total = Math.max(active.length, 1)

  const scored = active
    .filter((i) => !pinnedIds.has(i.id))
    .map((item) => {
      const titleTerms = new Set(tokenize(`${item.title} ${item.tags}`))
      const itemTerms = termsPerItem.get(item.id) ?? new Set<string>()

      let score = 0
      for (const term of queryTerms) {
        if (!itemTerms.has(term)) continue
        // Inverse document frequency: rare terms are more discriminating.
        const idf = Math.log(1 + total / (docFreq.get(term) ?? 1))
        // A hit in the title or tags is worth much more than one in the body.
        score += idf * (titleTerms.has(term) ? 3 : 1)
      }
      return { item, score }
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.item)

  // No lexical overlap at all (e.g. "hi", or a paraphrase we can't match):
  // fall back to the newest items so the agent still has company context.
  const ranked =
    scored.length > 0
      ? scored
      : active
          .filter((i) => !pinnedIds.has(i.id))
          .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())

  const out: KnowledgeItem[] = []
  let chars = 0
  for (const item of [...pinned, ...ranked]) {
    if (out.length >= limit) break
    const cost = item.title.length + item.body.length + 32
    if (chars + cost > maxChars && out.length > 0) break
    out.push(item)
    chars += cost
  }
  return out
}

export function renderKnowledge(items: KnowledgeItem[]): string {
  if (items.length === 0) return '(No knowledge base entries yet.)'
  return items
    .map((item, i) => {
      const tags = item.tags.trim() ? ` | tags: ${item.tags}` : ''
      return `[${i + 1}] ${item.title} (${item.category}${tags})\n${item.body}`
    })
    .join('\n\n')
}
