import Link from 'next/link'
import { AdminShell } from '@/components/AdminShell'
import { Badge, EmptyState, PageHeader } from '@/components/ui'
import { requireAdminPage } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { relativeTime } from '@/lib/format'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  await requireAdminPage()

  const [companies, connected, waiting] = await Promise.all([
    prisma.company.findMany({
      orderBy: { name: 'asc' },
      omit: { waAccessToken: true },
      include: {
        users: { select: { email: true }, orderBy: { createdAt: 'asc' } },
        conversations: {
          select: { lastMessageAt: true },
          orderBy: { lastMessageAt: 'desc' },
          take: 1,
        },
        _count: { select: { knowledge: true, conversations: true } },
      },
    }),
    prisma.company.findMany({
      where: { waPhoneNumberId: { not: null }, waAccessToken: { not: null } },
      select: { id: true },
    }),
    prisma.conversation.groupBy({
      by: ['companyId'],
      where: { status: 'needs_human' },
      _count: true,
    }),
  ])
  const connectedIds = new Set(connected.map((c) => c.id))
  const waitingFor = new Map(waiting.map((w) => [w.companyId, w._count]))
  const newCompany = (
    <Link href="/companies/new" className="btn btn-primary">
      Add company
    </Link>
  )

  return (
    <AdminShell>
      <div className="page">
        <PageHeader
          title="Companies"
          hint="Everyone using Relay. Open a company to see its inbox and settings."
          action={companies.length > 0 ? newCompany : undefined}
        />

        {companies.length === 0 ? (
          <EmptyState
            title="No companies yet"
            body="Add your first company, then give its team a login."
            action={newCompany}
          />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-sm bg-side text-white">
                <tr>
                  {['Company', 'Waiting', 'Chats', 'Answers', 'WhatsApp', 'Last message'].map(
                    (heading) => (
                      <th key={heading} className="font-medium px-4 py-2.5 whitespace-nowrap">
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {companies.map((company) => {
                  const count = waitingFor.get(company.id) ?? 0
                  const last = company.conversations[0]
                  return (
                    <tr key={company.id} className="relative hover:bg-panel-2">
                      <td className="px-4 py-3 min-w-56">
                        <Link
                          href={`/companies/${company.id}`}
                          className="font-semibold after:absolute after:inset-0"
                        >
                          {company.name}
                        </Link>
                        {company.isActive ? null : (
                          <span className="ml-2">
                            <Badge>Agent off</Badge>
                          </span>
                        )}
                        <p className="text-sm text-muted">
                          {company.users.map((u) => u.email).join(', ') || 'No login yet'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {count > 0 ? <Badge tone="warn">{count}</Badge> : '0'}
                      </td>
                      <td className="px-4 py-3">{company._count.conversations}</td>
                      <td className="px-4 py-3">{company._count.knowledge}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {connectedIds.has(company.id) ? (
                          company.waDisplayNumber || 'Connected'
                        ) : (
                          <span className="text-muted">Not connected</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted whitespace-nowrap">
                        {last ? relativeTime(last.lastMessageAt) : 'None'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  )
}
