import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import { Badge, SectionHeading, Stat, StatusBadge } from '@/components/ui'
import { prettyNumber, relativeTime } from '@/lib/format'

export const dynamic = 'force-dynamic'

export default async function CompanyOverviewPage(
  props: PageProps<'/companies/[id]'>,
) {
  const { id } = await props.params

  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      _count: { select: { knowledge: true, contacts: true, conversations: true } },
      conversations: {
        orderBy: { lastMessageAt: 'desc' },
        take: 6,
        include: {
          contact: { select: { name: true, waId: true } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { body: true, role: true },
          },
        },
      },
    },
  })
  if (!company) notFound()

  const messageCount = await prisma.message.count({
    where: { conversation: { companyId: id } },
  })

  const channelReady = Boolean(
    company.waPhoneNumberId && company.waAccessToken,
  )

  const checklist = [
    {
      done: company._count.knowledge > 0,
      label: 'Add knowledge the bot answers from',
      href: `/companies/${id}/knowledge`,
      cta: 'Add knowledge',
    },
    {
      done: channelReady,
      label: 'Link this company’s WhatsApp number',
      href: `/companies/${id}/settings`,
      cta: 'Open settings',
    },
    {
      done: company._count.contacts > 0,
      label: 'Feed in a customer WhatsApp number',
      href: `/companies/${id}/contacts`,
      cta: 'Add contact',
    },
  ]

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-7">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">
            {company.description || 'No description yet.'}
          </p>
        </div>
        <Link href={`/companies/${id}/inbox`} className="btn btn-primary">
          Open inbox
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <Stat label="Knowledge" value={company._count.knowledge} />
        <Stat label="Contacts" value={company._count.contacts} />
        <Stat label="Conversations" value={company._count.conversations} />
        <Stat label="Messages" value={messageCount} />
      </div>

      <section className="mb-8">
        <SectionHeading
          title="Setup"
          hint="Three things stand between a new company and a working bot."
        />
        <div className="card divide-y divide-[var(--border)]">
          {checklist.map((step) => (
            <div
              key={step.label}
              className="flex items-center gap-3 px-4 py-3.5 text-sm"
            >
              <span
                aria-hidden
                className={`size-5 shrink-0 rounded-full grid place-items-center text-[11px] font-bold ${
                  step.done
                    ? 'bg-accent text-[#04150c]'
                    : 'border border-line text-muted'
                }`}
              >
                {step.done ? '✓' : ''}
              </span>
              <span className={step.done ? 'text-muted line-through' : ''}>
                {step.label}
              </span>
              <span className="flex-1" />
              {step.done ? null : (
                <Link href={step.href} className="btn btn-ghost">
                  {step.cta}
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <SectionHeading title="Agent" />
        <dl className="card p-5 grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
          <div>
            <dt className="text-muted text-xs uppercase tracking-wide font-semibold">
              Introduces itself as
            </dt>
            <dd className="mt-1">{company.agentName}</dd>
          </div>
          <div>
            <dt className="text-muted text-xs uppercase tracking-wide font-semibold">
              Languages
            </dt>
            <dd className="mt-1">{company.languages}</dd>
          </div>
          <div>
            <dt className="text-muted text-xs uppercase tracking-wide font-semibold">
              Tone
            </dt>
            <dd className="mt-1">{company.tone}</dd>
          </div>
          <div>
            <dt className="text-muted text-xs uppercase tracking-wide font-semibold">
              WhatsApp channel
            </dt>
            <dd className="mt-1">
              {channelReady ? (
                <Badge tone="accent">Connected</Badge>
              ) : (
                <Badge tone="warn">Using .env fallback</Badge>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section>
        <SectionHeading
          title="Recent conversations"
          action={
            company.conversations.length > 0 ? (
              <Link href={`/companies/${id}/inbox`} className="btn btn-ghost">
                View all
              </Link>
            ) : undefined
          }
        />
        {company.conversations.length === 0 ? (
          <p className="card p-5 text-sm text-muted">
            Nothing yet. Add a contact and the conversation will appear here the
            moment they reply.
          </p>
        ) : (
          <ul className="card divide-y divide-[var(--border)]">
            {company.conversations.map((conversation) => (
              <li key={conversation.id}>
                <Link
                  href={`/companies/${id}/inbox?c=${conversation.id}`}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-panel-2 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {conversation.contact.name ||
                        prettyNumber(conversation.contact.waId)}
                    </p>
                    <p className="text-xs text-muted truncate mt-0.5">
                      {conversation.messages[0]?.body || 'No messages yet'}
                    </p>
                  </div>
                  <StatusBadge status={conversation.status} />
                  <span className="text-xs text-muted w-20 text-right shrink-0">
                    {relativeTime(conversation.lastMessageAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
