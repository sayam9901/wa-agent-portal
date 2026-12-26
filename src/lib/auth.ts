import { createHash, randomBytes } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { prisma } from './db'

const COOKIE = 'relay_session'
const SESSION_DAYS = 7

export type SessionUser = {
  id: string
  email: string
  role: string
  companyId: string | null
}

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex')

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000)

  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  await prisma.session.create({
    data: { id: hashToken(token), userId, expiresAt },
  })

  // Plain http on localhost, https through a tunnel or in production.
  const secure = (await headers()).get('x-forwarded-proto')?.startsWith('https')
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: Boolean(secure),
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
}

export async function destroySession(): Promise<void> {
  const store = await cookies()
  const token = store.get(COOKIE)?.value
  if (token) {
    await prisma.session.deleteMany({ where: { id: hashToken(token) } })
  }
  store.delete(COOKIE)
}

/** The logged-in user, or null. Cached for the duration of one render. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  const session = await prisma.session.findUnique({
    where: { id: hashToken(token) },
    select: {
      expiresAt: true,
      user: { select: { id: true, email: true, role: true, companyId: true } },
    },
  })
  if (!session || session.expiresAt < new Date()) return null
  return session.user
})

export const isAdmin = (user: SessionUser | null) => user?.role === 'admin'

export const canAccess = (user: SessionUser | null, companyId: string) =>
  user !== null && (isAdmin(user) || user.companyId === companyId)

/** Where someone lands after logging in. */
export const homePath = (user: SessionUser) =>
  isAdmin(user) ? '/admin' : `/companies/${user.companyId}`

// --- Pages: redirect or 404 -------------------------------------------------

export async function requireAdminPage(): Promise<SessionUser> {
  const user = await getUser()
  if (!user) redirect('/login')
  if (!isAdmin(user)) redirect(homePath(user))
  return user
}

/** Call from every company page: a layout alone doesn't re-run on navigation. */
export async function requireCompanyPage(companyId: string): Promise<SessionUser> {
  const user = await getUser()
  if (!user) redirect('/login')
  if (!canAccess(user, companyId)) notFound()
  return user
}

// --- API routes: return the response to send, or null when allowed ----------

const unauthorized = () =>
  Response.json({ error: 'Please log in' }, { status: 401 })
// 404, not 403, so a client can't discover which ids exist.
const missing = () => Response.json({ error: 'Not found' }, { status: 404 })

export async function denyUnlessAdmin(): Promise<Response | null> {
  const user = await getUser()
  if (!user) return unauthorized()
  return isAdmin(user) ? null : missing()
}

export async function denyUnlessCompany(
  companyId: string | undefined,
): Promise<Response | null> {
  const user = await getUser()
  if (!user) return unauthorized()
  return companyId && canAccess(user, companyId) ? null : missing()
}

export async function denyUnlessConversation(id: string) {
  const row = await prisma.conversation.findUnique({
    where: { id },
    select: { companyId: true },
  })
  return denyUnlessCompany(row?.companyId)
}
