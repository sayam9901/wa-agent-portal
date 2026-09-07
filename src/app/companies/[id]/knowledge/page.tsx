import { prisma } from '@/lib/db'
import { KnowledgeManager } from '@/components/KnowledgeManager'

export const dynamic = 'force-dynamic'

export default async function KnowledgePage(
  props: PageProps<'/companies/[id]/knowledge'>,
) {
  const { id } = await props.params
  const items = await prisma.knowledgeItem.findMany({
    where: { companyId: id },
    orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
  })

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Knowledge base</h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Everything this company wants its bot to know. The agent answers{' '}
          <em>only</em> from these entries — if a question isn&apos;t covered, it
          says so and flags the chat for a human instead of guessing.
        </p>
      </div>
      <KnowledgeManager companyId={id} items={items} />
    </div>
  )
}
