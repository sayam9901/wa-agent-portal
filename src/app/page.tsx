import { redirect } from 'next/navigation'
import { getUser, homePath } from '@/lib/auth'

export default async function HomePage() {
  const user = await getUser()
  redirect(user ? homePath(user) : '/login')
}
