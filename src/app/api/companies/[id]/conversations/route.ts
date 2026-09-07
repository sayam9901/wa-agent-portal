import type { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]/conversations'>,
) {
  const { id } = await ctx.params
  const conversations = await prisma.conversation.findMany({
    where: { companyId: id },
    orderBy: { lastMessageAt: 'desc' },
    include: {
      contact: { select: { id: true, name: true, waId: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { body: true, role: true, createdAt: true },
      },
      _count: { select: { messages: true } },
    },
  })
  return Response.json({ conversations })
}
