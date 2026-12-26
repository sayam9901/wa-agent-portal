import { requireCompanyPage } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Inbox } from '@/components/Inbox'

export const dynamic = 'force-dynamic'

export default async function InboxPage(props: PageProps<'/companies/[id]/inbox'>) {
  const { id } = await props.params
  await requireCompanyPage(id)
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
    <Inbox
      companyId={id}
      initialConversations={conversations}
      initialDetail={detail}
      openChat={Boolean(requested)}
    />
  )
}
