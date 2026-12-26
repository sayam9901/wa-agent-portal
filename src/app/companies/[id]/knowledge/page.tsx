import { requireCompanyPage } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { KnowledgeManager } from '@/components/KnowledgeManager'

export const dynamic = 'force-dynamic'

export default async function KnowledgePage(
  props: PageProps<'/companies/[id]/knowledge'>,
) {
  const { id } = await props.params
  await requireCompanyPage(id)
  const [company, items] = await Promise.all([
    prisma.company.findUniqueOrThrow({
      where: { id },
      select: { agentName: true },
    }),
    prisma.knowledgeItem.findMany({
      where: { companyId: id },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    }),
  ])

  return (
    <div className="page">
      <KnowledgeManager companyId={id} agentName={company.agentName} items={items} />
    </div>
  )
}
