import Link from 'next/link'
import { prisma } from '@/lib/db'
import { Shell } from '@/components/Shell'
import { Badge, EmptyState, Stat } from '@/components/ui'
import { relativeTime } from '@/lib/format'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const [companies, needsHuman, totalMessages] = await Promise.all([
    prisma.company.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { knowledge: true, contacts: true, conversations: true } },
      },
    }),
    prisma.conversation.count({ where: { status: 'needs_human' } }),
    prisma.message.count(),
  ])

  return (
    <Shell>
      <div className="mb-7">
        <h1 className="text-2xl font-semibold tracking-tight">Companies</h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Each company gets its own knowledge base, WhatsApp number and agent
          persona. Add what the bot should know, feed in customer numbers, and it
          answers on that company&apos;s behalf in real time.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <Stat label="Companies" value={companies.length} />
        <Stat
          label="Contacts"
          value={companies.reduce((n, c) => n + c._count.contacts, 0)}
        />
        <Stat label="Messages" value={totalMessages} />
        <Stat label="Needs human" value={needsHuman} />
      </div>

      {companies.length === 0 ? (
        <EmptyState
          title="No companies yet"
          body="Create your first company, paste in whatever you want its bot to know, then add a customer's WhatsApp number to start a conversation."
          action={
            <Link href="/companies/new" className="btn btn-primary">
              Create a company
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {companies.map((company) => (
            <Link
              key={company.id}
              href={`/companies/${company.id}`}
              className="card p-5 hover:border-accent transition-colors group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-semibold truncate group-hover:text-accent-text transition-colors">
                    {company.name}
                  </h2>
                  <p className="text-xs text-muted font-mono mt-0.5">
                    {company.waDisplayNumber || 'no number linked'}
                  </p>
                </div>
                {company.isActive ? (
                  <Badge tone="accent">Live</Badge>
                ) : (
                  <Badge>Paused</Badge>
                )}
              </div>

              <p className="text-sm text-muted mt-3 line-clamp-2 min-h-10">
                {company.description || 'No description yet.'}
              </p>

              <dl className="flex items-center gap-5 mt-4 pt-4 border-t border-line text-xs">
                <div>
                  <dt className="text-muted">Knowledge</dt>
                  <dd className="font-semibold tabular-nums mt-0.5">
                    {company._count.knowledge}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Contacts</dt>
                  <dd className="font-semibold tabular-nums mt-0.5">
                    {company._count.contacts}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Chats</dt>
                  <dd className="font-semibold tabular-nums mt-0.5">
                    {company._count.conversations}
                  </dd>
                </div>
                <div className="ml-auto text-right">
                  <dt className="text-muted">Created</dt>
                  <dd className="mt-0.5">{relativeTime(company.createdAt)}</dd>
                </div>
              </dl>
            </Link>
          ))}
        </div>
      )}
    </Shell>
  )
}
