import { AdminShell } from '@/components/AdminShell'
import { CompanyForm } from '@/components/CompanyForm'
import { PageHeader } from '@/components/ui'
import { requireAdminPage } from '@/lib/auth'

export default async function NewCompanyPage() {
  await requireAdminPage()

  return (
    <AdminShell>
      <div className="page">
        <PageHeader
          title="Add company"
          hint="Only the name is required. You can fill in the rest later."
        />
        <CompanyForm showChannel />
      </div>
    </AdminShell>
  )
}
