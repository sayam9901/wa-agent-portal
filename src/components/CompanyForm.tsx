'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/client-api'
import { FormError, SectionHeading } from '@/components/ui'

export type CompanyFormValues = {
  name: string
  description: string
  website: string
  supportEmail: string
  supportPhone: string
  timezone: string
  agentName: string
  tone: string
  languages: string
  systemPrompt: string
  greeting: string
  handoffNote: string
  isActive: boolean
  waPhoneNumberId: string
  waDisplayNumber: string
  waAccessToken: string
}

const BLANK: CompanyFormValues = {
  name: '',
  description: '',
  website: '',
  supportEmail: '',
  supportPhone: '',
  timezone: 'UTC',
  agentName: 'Assistant',
  tone: 'friendly, concise, professional',
  languages: 'English',
  systemPrompt: '',
  greeting: '',
  handoffNote: '',
  isActive: true,
  waPhoneNumberId: '',
  waDisplayNumber: '',
  waAccessToken: '',
}

export function CompanyForm({
  companyId,
  initial,
}: {
  companyId?: string
  initial?: Partial<CompanyFormValues>
}) {
  const router = useRouter()
  const [values, setValues] = useState<CompanyFormValues>({ ...BLANK, ...initial })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  function set<K extends keyof CompanyFormValues>(key: K, value: CompanyFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
    setSaved(false)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (companyId) {
        await api(`/api/companies/${companyId}`, { method: 'PATCH', json: values })
        setSaved(true)
        router.refresh()
      } else {
        const { company } = await api<{ company: { id: string } }>('/api/companies', {
          method: 'POST',
          json: values,
        })
        router.push(`/companies/${company.id}/knowledge`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6 max-w-3xl">
      <section className="card p-5">
        <SectionHeading
          title="Company profile"
          hint="The basics. Anything you put here is fair game for the agent to quote to a customer."
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">
              Company name
            </label>
            <input
              id="name"
              className="field"
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Acme Logistics"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">
              What the company does
            </label>
            <textarea
              id="description"
              className="field"
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Same-day courier service across Mumbai and Pune, founded 2019."
            />
          </div>
          <div>
            <label className="label" htmlFor="website">
              Website
            </label>
            <input
              id="website"
              className="field"
              value={values.website}
              onChange={(e) => set('website', e.target.value)}
              placeholder="https://acme.example"
            />
          </div>
          <div>
            <label className="label" htmlFor="timezone">
              Timezone
            </label>
            <input
              id="timezone"
              className="field"
              value={values.timezone}
              onChange={(e) => set('timezone', e.target.value)}
              placeholder="Asia/Kolkata"
            />
          </div>
          <div>
            <label className="label" htmlFor="supportEmail">
              Support email
            </label>
            <input
              id="supportEmail"
              className="field"
              value={values.supportEmail}
              onChange={(e) => set('supportEmail', e.target.value)}
              placeholder="help@acme.example"
            />
          </div>
          <div>
            <label className="label" htmlFor="supportPhone">
              Support phone
            </label>
            <input
              id="supportPhone"
              className="field"
              value={values.supportPhone}
              onChange={(e) => set('supportPhone', e.target.value)}
              placeholder="+91 22 4000 1234"
            />
          </div>
        </div>
      </section>

      <section className="card p-5">
        <SectionHeading
          title="Agent persona"
          hint="How the bot introduces itself and sounds when it replies on this company's behalf."
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="agentName">
              Agent name
            </label>
            <input
              id="agentName"
              className="field"
              value={values.agentName}
              onChange={(e) => set('agentName', e.target.value)}
              placeholder="Riya"
            />
          </div>
          <div>
            <label className="label" htmlFor="languages">
              Languages
            </label>
            <input
              id="languages"
              className="field"
              value={values.languages}
              onChange={(e) => set('languages', e.target.value)}
              placeholder="English, Hindi, Marathi"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="tone">
              Tone
            </label>
            <input
              id="tone"
              className="field"
              value={values.tone}
              onChange={(e) => set('tone', e.target.value)}
              placeholder="warm, efficient, never pushy"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="greeting">
              Opening message
            </label>
            <textarea
              id="greeting"
              className="field"
              value={values.greeting}
              onChange={(e) => set('greeting', e.target.value)}
              placeholder="Hi! This is Riya from Acme Logistics. How can I help you today?"
            />
            <p className="text-xs text-muted mt-1.5">
              Sent when you add a contact with &ldquo;send opening message&rdquo;
              ticked.
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="handoffNote">
              Message when escalating to a human
            </label>
            <textarea
              id="handoffNote"
              className="field"
              value={values.handoffNote}
              onChange={(e) => set('handoffNote', e.target.value)}
              placeholder="Let me check with the team and get back to you shortly."
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="systemPrompt">
              Extra instructions (optional)
            </label>
            <textarea
              id="systemPrompt"
              className="field"
              value={values.systemPrompt}
              onChange={(e) => set('systemPrompt', e.target.value)}
              placeholder="Never quote delivery times for international shipments. Always ask for an order ID before checking status."
            />
            <p className="text-xs text-muted mt-1.5">
              Appended to the agent&apos;s system prompt. Good for hard rules the
              knowledge base can&apos;t express.
            </p>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <SectionHeading
          title="WhatsApp channel"
          hint="From Meta → WhatsApp → API Setup. Leave blank to fall back to the shared credentials in your .env while testing."
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="waPhoneNumberId">
              Phone number ID
            </label>
            <input
              id="waPhoneNumberId"
              className="field font-mono"
              value={values.waPhoneNumberId}
              onChange={(e) => set('waPhoneNumberId', e.target.value)}
              placeholder="123456789012345"
            />
          </div>
          <div>
            <label className="label" htmlFor="waDisplayNumber">
              Display number
            </label>
            <input
              id="waDisplayNumber"
              className="field"
              value={values.waDisplayNumber}
              onChange={(e) => set('waDisplayNumber', e.target.value)}
              placeholder="+91 90000 00000"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="waAccessToken">
              Access token
            </label>
            <input
              id="waAccessToken"
              type="password"
              className="field font-mono"
              value={values.waAccessToken}
              onChange={(e) => set('waAccessToken', e.target.value)}
              placeholder="EAAG..."
              autoComplete="off"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 mt-5 pt-5 border-t border-line cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-[var(--accent)]"
            checked={values.isActive}
            onChange={(e) => set('isActive', e.target.checked)}
          />
          <span className="text-sm">
            Agent is live
            <span className="block text-xs text-muted mt-0.5">
              Untick to stop the bot replying for this company. Inbound messages
              are still recorded.
            </span>
          </span>
        </label>
      </section>

      <FormError message={error} />

      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : companyId ? 'Save changes' : 'Create company'}
        </button>
        {saved ? <span className="text-sm text-accent-text">Saved</span> : null}
      </div>
    </form>
  )
}
