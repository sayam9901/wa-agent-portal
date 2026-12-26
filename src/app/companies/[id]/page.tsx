import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Avatar, ChatStatus, PageHeader } from '@/components/ui'
import { isAdmin, requireCompanyPage } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { daysAgo, prettyNumber, relativeTime } from '@/lib/format'

export const dynamic = 'force-dynamic'

const CHAT_INCLUDE = {
  contact: { select: { name: true, waId: true } },
  messages: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: { body: true },
  },
}

export default async function CompanyOverviewPage(
  props: PageProps<'/companies/[id]'>,
) {
  const { id } = await props.params
  const user = await requireCompanyPage(id)
  const base = `/companies/${id}`

  const [company, waiting, recent, week] = await Promise.all([
    prisma.company.findUnique({
      where: { id },
      include: { _count: { select: { knowledge: true, contacts: true } } },
    }),
    prisma.conversation.findMany({
      where: { companyId: id, status: 'needs_human' },
      orderBy: { lastMessageAt: 'asc' },
      include: CHAT_INCLUDE,
    }),
    prisma.conversation.findMany({
      where: { companyId: id, status: { not: 'needs_human' } },
      orderBy: { lastMessageAt: 'desc' },
      take: 6,
      include: CHAT_INCLUDE,
    }),
    prisma.message.groupBy({
      by: ['role'],
      where: { conversation: { companyId: id }, createdAt: { gte: daysAgo(7) } },
      _count: true,
    }),
  ])
  if (!company) notFound()

  const sent = (role: string) => week.find((w) => w.role === role)?._count ?? 0
  const setup = [
    {
      done: company._count.knowledge > 0,
      label: `Teach ${company.agentName} your first answer`,
      href: `${base}/knowledge`,
    },
    {
      done: Boolean(company.waPhoneNumberId && company.waAccessToken),
      label: 'Connect a WhatsApp number',
      // Only admins can connect numbers.
      href: isAdmin(user) ? `${base}/settings` : null,
    },
    {
      done: company._count.contacts > 0,
      label: 'Add a customer to try a chat',
      href: `${base}/contacts`,
    },
  ].filter((step) => !step.done)

  return (
    <div className="page">
      <PageHeader
        title={
          waiting.length === 0
            ? 'Nobody is waiting'
            : waiting.length === 1
              ? '1 customer is waiting for you'
              : `${waiting.length} customers are waiting for you`
        }
        hint={
          waiting.length === 0
            ? `${company.agentName} will pass a chat here when it needs a person.`
            : `${company.agentName} ${waiting.length === 1 ? "couldn't finish this one." : "couldn't finish these. Longest wait first."}`
        }
      />

      <div className="grid xl:grid-cols-[minmax(0,1fr)_22rem] gap-x-8 gap-y-10 items-start">
        <div className="min-w-0">
          {waiting.length > 0 ? (
            <ul className="card divide-y divide-[#ecd9ab] bg-warn-soft border-[#ecd9ab] mb-10">
              {waiting.map((chat) => (
                <ChatRow key={chat.id} chat={chat} base={base} detail={chat.handoffReason} />
              ))}
            </ul>
          ) : null}

          <section>
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-xl font-semibold">Recent chats</h2>
              <Link href={`${base}/inbox`} className="link">
                Open inbox
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="card px-4 py-5 text-muted">
                Chats appear here as soon as a customer writes in.
              </p>
            ) : (
              <ul className="card divide-y divide-line">
                {recent.map((chat) => (
                  <ChatRow key={chat.id} chat={chat} base={base} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          {setup.length > 0 ? (
            <section className="card p-5">
              <h2 className="text-xl font-semibold mb-2">Finish setting up</h2>
              <ul className="divide-y divide-line">
                {setup.map((step) => (
                  <li key={step.label} className="py-3 last:pb-0">
                    <p>{step.label}</p>
                    {step.href ? (
                      <Link href={step.href} className="link">
                        Set up
                      </Link>
                    ) : (
                      <p className="text-muted">Relay does this for you</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="card p-5">
            <h2 className="text-xl font-semibold mb-2">Last 7 days</h2>
            <dl className="divide-y divide-line">
              <Figure
                label="From customers"
                value={sent('user')}
                mark="bg-white border border-[#b9c2d0]"
              />
              <Figure
                label={`Sent by ${company.agentName}`}
                value={sent('assistant')}
                mark="bg-agent"
              />
              <Figure
                label="Sent by your team"
                value={sent('human_agent')}
                mark="bg-marigold"
              />
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="text-xl font-semibold mb-2">Your agent, {company.agentName}</h2>
            <p className="text-muted">
              {company.isActive ? 'Answering customers' : 'Switched off'} in{' '}
              {company.languages}, using {company._count.knowledge}{' '}
              {company._count.knowledge === 1 ? 'answer' : 'answers'}.
            </p>
            <div className="flex gap-5 mt-3">
              <Link href={`${base}/knowledge`} className="link">
                Edit answers
              </Link>
              <Link href={`${base}/settings`} className="link">
                Change settings
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Figure({ label, value, mark }: { label: string; value: number; mark: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 last:pb-0">
      <dt className="flex items-center gap-2.5">
        <span aria-hidden className={`size-3 rounded-sm ${mark}`} />
        {label}
      </dt>
      <dd className="text-2xl font-semibold leading-none">{value}</dd>
    </div>
  )
}

function ChatRow({
  chat,
  base,
  detail,
}: {
  chat: {
    id: string
    status: string
    botPaused: boolean
    lastMessageAt: Date
    contact: { name: string | null; waId: string }
    messages: { body: string }[]
  }
  base: string
  detail?: string | null
}) {
  return (
    <li>
      <Link
        href={`${base}/inbox?c=${chat.id}`}
        className={`flex items-center gap-3 px-4 py-3 ${
          detail === undefined ? 'hover:bg-panel-2' : 'hover:bg-[#fae7bd]'
        }`}
      >
        <Avatar name={chat.contact.name} waId={chat.contact.waId} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium truncate">
            {chat.contact.name || prettyNumber(chat.contact.waId)}
          </span>
          <span className="block text-muted truncate">
            {detail || chat.messages[0]?.body || 'No messages yet'}
          </span>
          {detail === undefined ? (
            <ChatStatus status={chat.status} botPaused={chat.botPaused} />
          ) : null}
        </span>
        <span className="text-sm text-muted shrink-0">
          {relativeTime(chat.lastMessageAt)}
        </span>
      </Link>
    </li>
  )
}
