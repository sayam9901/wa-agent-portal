import { prisma } from '@/lib/db'
import { Inbox } from '@/components/Inbox'

export const dynamic = 'force-dynamic'

export default async function InboxPage(props: PageProps<'/companies/[id]/inbox'>) {
  const { id } = await props.params
  const { c } = await props.searchParams
  const requested = Array.isArray(c) ? c[0] : c

  // Server-render the first payload so the inbox paints with data instead of
  // fetching on mount. Live updates then arrive over SSE.
  const conversations = await prisma.conversation.findMany({
    where: { companyId: id },
    orderBy: { lastMessageAt: 'desc' },
    include: {
      contact: { select: { id: true, name: true, waId: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { body: true, role: true, createdAt: true },
      },
      _count: { select: { messages: true } },
    },
  })

  const selectedId =
    (requested && conversations.some((c) => c.id === requested) ? requested : null) ??
    conversations[0]?.id ??
    null

  const detail = selectedId
    ? await prisma.conversation.findUnique({
        where: { id: selectedId },
        include: {
          contact: true,
          company: { select: { agentName: true } },
          messages: { orderBy: { createdAt: 'asc' } },
        },
      })
    : null

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Live transcripts. The bot answers on its own; step in any time and it
          pauses for that thread until you hand it back.
        </p>
      </div>
      <Inbox
        companyId={id}
        initialConversations={conversations}
        initialDetail={detail}
      />
    </div>
  )
}
