import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import { ContactManager } from '@/components/ContactManager'

export const dynamic = 'force-dynamic'

export default async function ContactsPage(
  props: PageProps<'/companies/[id]/contacts'>,
) {
  const { id } = await props.params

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
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Contacts</h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Feed in the WhatsApp numbers you want the bot to talk to. Anyone who
          messages the company&apos;s number is also added here automatically.
        </p>
      </div>
      <ContactManager
        companyId={id}
        contacts={contacts}
        hasGreeting={Boolean(company.greeting?.trim())}
      />
    </div>
  )
}
