import { notFound } from 'next/navigation'
import { isAdmin, requireCompanyPage } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ClientLogins } from '@/components/ClientLogins'
import { CompanyForm } from '@/components/CompanyForm'
import { DeleteCompanyButton } from '@/components/DeleteCompanyButton'
import { FormSection, PageHeader } from '@/components/ui'

export const dynamic = 'force-dynamic'

export default async function SettingsPage(
  props: PageProps<'/companies/[id]/settings'>,
) {
  const { id } = await props.params
  const user = await requireCompanyPage(id)
  const company = await prisma.company.findUnique({
    where: { id },
    include: { users: { select: { email: true }, orderBy: { createdAt: 'asc' } } },
  })
  if (!company) notFound()

  const admin = isAdmin(user)
  const webhookBase =
    process.env.APP_URL?.replace(/\/$/, '') || 'https://your-tunnel.example'

  return (
    <div className="page">
      <PageHeader
        title="Settings"
        hint={
          admin
            ? 'Company details, agent, WhatsApp number and logins.'
            : 'Your company details and how your agent sounds.'
        }
      />

      <CompanyForm
        companyId={company.id}
        showChannel={admin}
        tokenSaved={Boolean(admin && company.waAccessToken)}
        initial={{
          name: company.name,
          description: company.description ?? '',
          website: company.website ?? '',
          supportEmail: company.supportEmail ?? '',
          supportPhone: company.supportPhone ?? '',
          timezone: company.timezone,
          agentName: company.agentName,
          tone: company.tone,
          languages: company.languages,
          systemPrompt: company.systemPrompt ?? '',
          greeting: company.greeting ?? '',
          handoffNote: company.handoffNote ?? '',
          isActive: company.isActive,
          waPhoneNumberId: (admin && company.waPhoneNumberId) || '',
          waDisplayNumber: company.waDisplayNumber ?? '',
        }}
      />

      {admin ? (
        <>
          <ClientLogins
            companyId={company.id}
            emails={company.users.map((u) => u.email)}
          />

          <FormSection
            title="Webhook"
            hint="Paste into Meta under WhatsApp, Configuration. Then subscribe to the messages field."
          >
            <code className="block card px-3 py-2.5 text-sm break-all">
              {webhookBase}/api/whatsapp/webhook
            </code>
            <p className="hint">
              The verify token is WHATSAPP_VERIFY_TOKEN in your .env file. Every company
              shares this one address.
            </p>
          </FormSection>

          <FormSection
            title="Delete company"
            hint="Removes its answers, customers, chats and logins for good."
          >
            <DeleteCompanyButton companyId={company.id} companyName={company.name} />
          </FormSection>
        </>
      ) : null}
    </div>
  )
}
