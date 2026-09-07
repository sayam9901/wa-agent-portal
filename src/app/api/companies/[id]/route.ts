import type { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { companyUpdateSchema, jsonError } from '@/lib/validation'

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]'>,
) {
  const { id } = await ctx.params
  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      knowledge: { orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }] },
      _count: { select: { contacts: true, conversations: true } },
    },
  })
  if (!company) return Response.json({ error: 'Company not found' }, { status: 404 })
  return Response.json({ company })
}

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]'>,
) {
  try {
    const { id } = await ctx.params
    const input = companyUpdateSchema.parse(await request.json())
    const company = await prisma.company.update({ where: { id }, data: input })
    return Response.json({ company })
  } catch (error) {
    return jsonError(error)
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]'>,
) {
  try {
    const { id } = await ctx.params
    await prisma.company.delete({ where: { id } })
    return new Response(null, { status: 204 })
  } catch (error) {
    return jsonError(error)
  }
}
