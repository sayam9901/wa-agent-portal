import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import { Shell } from '@/components/Shell'
import { CompanyNav } from '@/components/CompanyNav'
import { Badge } from '@/components/ui'

export const dynamic = 'force-dynamic'

export default async function CompanyLayout(props: LayoutProps<'/companies/[id]'>) {
  const { id } = await props.params

  const [company, needsHumanCount] = await Promise.all([
    prisma.company.findUnique({ where: { id } }),
    prisma.conversation.count({ where: { companyId: id, status: 'needs_human' } }),
  ])

  if (!company) notFound()

  return (
    <Shell
      sidebar={
        <div>
          <Link href="/" className="text-xs text-muted hover:text-ink">
            ← All companies
          </Link>
          <div className="mt-4 mb-5">
            <p className="font-semibold leading-tight">{company.name}</p>
            <p className="text-xs text-muted font-mono mt-1">
              {company.waDisplayNumber || 'no number linked'}
            </p>
            <div className="mt-2.5">
              {company.isActive ? (
                <Badge tone="accent">Agent live</Badge>
              ) : (
                <Badge tone="warn">Agent paused</Badge>
              )}
            </div>
          </div>
          <CompanyNav companyId={company.id} needsHumanCount={needsHumanCount} />
        </div>
      }
    >
      {props.children}
    </Shell>
  )
}
