import Link from 'next/link'
import { Shell } from '@/components/Shell'
import { CompanyForm } from '@/components/CompanyForm'

export default function NewCompanyPage() {
  return (
    <Shell>
      <nav className="text-sm text-muted mb-5">
        <Link href="/" className="hover:text-ink">
          Companies
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">New</span>
      </nav>

      <h1 className="text-2xl font-semibold tracking-tight mb-1">New company</h1>
      <p className="text-sm text-muted mb-7 max-w-2xl">
        Only the name is required — you can fill in the rest later. Next step will
        be adding the knowledge the bot answers from.
      </p>

      <CompanyForm />
    </Shell>
  )
}
