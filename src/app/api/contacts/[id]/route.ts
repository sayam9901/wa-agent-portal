import type { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { jsonError } from '@/lib/validation'

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<'/api/contacts/[id]'>,
) {
  try {
    const { id } = await ctx.params
    await prisma.contact.delete({ where: { id } })
    return new Response(null, { status: 204 })
  } catch (error) {
    return jsonError(error)
  }
}
