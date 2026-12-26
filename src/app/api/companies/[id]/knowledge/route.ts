import type { NextRequest } from 'next/server'
import { denyUnlessCompany } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { jsonError, knowledgeCreateSchema } from '@/lib/validation'

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]/knowledge'>,
) {
  const { id } = await ctx.params
  const denied = await denyUnlessCompany(id)
  if (denied) return denied
  const knowledge = await prisma.knowledgeItem.findMany({
    where: { companyId: id },
    orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
  })
  return Response.json({ knowledge })
}

export async function POST(
  request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]/knowledge'>,
) {
  try {
    const { id } = await ctx.params
    const denied = await denyUnlessCompany(id)
    if (denied) return denied
    const input = knowledgeCreateSchema.parse(await request.json())
    const item = await prisma.knowledgeItem.create({
      data: { ...input, companyId: id },
    })
    return Response.json({ item }, { status: 201 })
  } catch (error) {
    return jsonError(error)
  }
}
