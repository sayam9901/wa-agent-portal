import type { NextRequest } from 'next/server'
import { denyUnlessAdmin, denyUnlessCompany, getUser, isAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { companyCreateSchema, jsonError, parseUpdate } from '@/lib/validation'

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<'/api/companies/[id]'>,
) {
  const { id } = await ctx.params
  const denied = await denyUnlessCompany(id)
  if (denied) return denied
  const company = await prisma.company.findUnique({
    where: { id },
    omit: { waAccessToken: true },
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
    const denied = await denyUnlessCompany(id)
    if (denied) return denied
    const input = parseUpdate(companyCreateSchema.partial(), await request.json())

    if (!isAdmin(await getUser())) {
      // Only an admin connects WhatsApp numbers: they decide which company
      // receives a number's messages.
      delete input.waPhoneNumberId
      delete input.waDisplayNumber
      delete input.waAccessToken
    } else if (input.waPhoneNumberId === null) {
      // Disconnecting the number also drops its token.
      input.waAccessToken = null
    } else if (!input.waAccessToken) {
      // The saved token is never sent to the browser, so blank means "keep it".
      delete input.waAccessToken
    }

    const company = await prisma.company.update({
      where: { id },
      data: input,
      omit: { waAccessToken: true },
    })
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
    const denied = await denyUnlessAdmin()
    if (denied) return denied
    await prisma.company.delete({ where: { id } })
    return new Response(null, { status: 204 })
  } catch (error) {
    return jsonError(error)
  }
}
