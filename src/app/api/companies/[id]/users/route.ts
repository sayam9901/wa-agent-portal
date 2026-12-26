import type { NextRequest } from 'next/server'
import { denyUnlessAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { hashPassword } from '@/lib/password'
import { clientLoginSchema, jsonError } from '@/lib/validation'

/** Create a client login for this company, or reset the password of one it has. */
export async function POST(
  request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]/users'>,
) {
  const denied = await denyUnlessAdmin()
  if (denied) return denied
  try {
    const { id: companyId } = await ctx.params
    const { email, password } = clientLoginSchema.parse(await request.json())

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing && existing.companyId !== companyId) {
      return Response.json(
        { error: 'That email already belongs to another account' },
        { status: 409 },
      )
    }

    const passwordHash = await hashPassword(password)
    if (existing) {
      // Deleting the sessions logs out anyone using the old password.
      await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash, sessions: { deleteMany: {} } },
      })
    } else {
      await prisma.user.create({
        data: { email, passwordHash, role: 'client', companyId },
      })
    }
    return Response.json({ email, created: !existing }, { status: 201 })
  } catch (error) {
    return jsonError(error)
  }
}
