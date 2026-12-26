import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Icon } from '@/components/icons'
import { NavLink } from '@/components/NavLink'
import { Shell } from '@/components/Shell'
import { isAdmin, requireCompanyPage } from '@/lib/auth'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

export default async function CompanyLayout(props: LayoutProps<'/companies/[id]'>) {
  const { id } = await props.params
  const user = await requireCompanyPage(id)

  const [company, waiting] = await Promise.all([
    prisma.company.findUnique({
      where: { id },
      select: { name: true, agentName: true, isActive: true },
    }),
    prisma.conversation.count({ where: { companyId: id, status: 'needs_human' } }),
  ])
  if (!company) notFound()

  const base = `/companies/${id}`
  return (
    <Shell
      heading={
        <>
          {isAdmin(user) ? (
            <Link
              href="/admin"
              className="flex items-center gap-1 -ml-1 mb-2 text-sm hover:text-white"
            >
              <Icon name="back" />
              All companies
            </Link>
          ) : null}
          <p className="text-white font-semibold leading-tight">{company.name}</p>
          <p className="text-sm">
            {company.agentName} is {company.isActive ? 'answering' : 'switched off'}
          </p>
        </>
      }
      nav={
        <>
          <NavLink href={base} exact icon="overview" label="Overview" />
          <NavLink href={`${base}/inbox`} icon="inbox" label="Inbox" count={waiting} />
          <NavLink href={`${base}/knowledge`} icon="knowledge" label="Answers" />
          <NavLink href={`${base}/contacts`} icon="contacts" label="Customers" />
          <NavLink href={`${base}/settings`} icon="settings" label="Settings" />
        </>
      }
    >
      {props.children}
    </Shell>
  )
}
