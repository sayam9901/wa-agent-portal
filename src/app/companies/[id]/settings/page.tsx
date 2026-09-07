import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import { CompanyForm } from '@/components/CompanyForm'
import { DeleteCompanyButton } from '@/components/DeleteCompanyButton'
import { SectionHeading } from '@/components/ui'

export const dynamic = 'force-dynamic'

export default async function SettingsPage(
  props: PageProps<'/companies/[id]/settings'>,
) {
  const { id } = await props.params
  const company = await prisma.company.findUnique({ where: { id } })
  if (!company) notFound()

  const webhookBase =
    process.env.APP_URL?.replace(/\/$/, '') || 'https://your-tunnel.example'

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Profile, agent persona and the WhatsApp number this company replies from.
        </p>
      </div>

      <CompanyForm
        companyId={company.id}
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
          waPhoneNumberId: company.waPhoneNumberId ?? '',
          waDisplayNumber: company.waDisplayNumber ?? '',
          waAccessToken: company.waAccessToken ?? '',
        }}
      />

      <section className="card p-5 mt-6 max-w-3xl">
        <SectionHeading
          title="Webhook"
          hint="Paste this into Meta → WhatsApp → Configuration → Webhook, and subscribe to the “messages” field."
        />
        <code className="block text-xs font-mono bg-bg border border-line rounded-lg px-3 py-2.5 break-all">
          {webhookBase}/api/whatsapp/webhook
        </code>
        <p className="text-xs text-muted mt-2">
          Use the verify token from <span className="font-mono">WHATSAPP_VERIFY_TOKEN</span>{' '}
          in your environment. One webhook URL serves every company — messages are
          routed by Phone number ID.
        </p>
      </section>

      <section className="card p-5 mt-6 max-w-3xl border-danger/40">
        <SectionHeading
          title="Danger zone"
          hint="Deleting a company removes its knowledge base, contacts and every conversation."
        />
        <DeleteCompanyButton companyId={company.id} companyName={company.name} />
      </section>
    </div>
  )
}
