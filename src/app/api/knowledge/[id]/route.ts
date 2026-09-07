import type { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { jsonError, knowledgeUpdateSchema } from '@/lib/validation'

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<'/api/knowledge/[id]'>,
) {
  try {
    const { id } = await ctx.params
    const input = knowledgeUpdateSchema.parse(await request.json())
    const item = await prisma.knowledgeItem.update({ where: { id }, data: input })
    return Response.json({ item })
  } catch (error) {
    return jsonError(error)
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<'/api/knowledge/[id]'>,
) {
  try {
    const { id } = await ctx.params
    await prisma.knowledgeItem.delete({ where: { id } })
    return new Response(null, { status: 204 })
  } catch (error) {
    return jsonError(error)
  }
}
