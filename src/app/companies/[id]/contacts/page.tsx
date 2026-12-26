import { notFound } from 'next/navigation'
import { requireCompanyPage } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ContactManager } from '@/components/ContactManager'

export const dynamic = 'force-dynamic'

export default async function ContactsPage(
  props: PageProps<'/companies/[id]/contacts'>,
) {
  const { id } = await props.params
  await requireCompanyPage(id)

  const [company, contacts] = await Promise.all([
    prisma.company.findUnique({
      where: { id },
      select: { greeting: true },
    }),
    prisma.contact.findMany({
      where: { companyId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        conversations: {
          select: { id: true, status: true, lastMessageAt: true },
          take: 1,
        },
      },
    }),
  ])
  if (!company) notFound()

  return (
    <div className="page">
      <ContactManager
        companyId={id}
        contacts={contacts}
        hasGreeting={Boolean(company.greeting?.trim())}
      />
    </div>
  )
}
