import type { NextRequest } from 'next/server'
import { denyUnlessCompany } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { jsonError } from '@/lib/validation'

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<'/api/contacts/[id]'>,
) {
  try {
    const { id } = await ctx.params
    const existing = await prisma.contact.findUnique({ where: { id } })
    const denied = await denyUnlessCompany(existing?.companyId)
    if (denied) return denied
    await prisma.contact.delete({ where: { id } })
    return new Response(null, { status: 204 })
  } catch (error) {
    return jsonError(error)
  }
}
