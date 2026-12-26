import type { NextRequest } from 'next/server'
import { denyUnlessAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { companyCreateSchema, jsonError, slugify } from '@/lib/validation'

export async function GET() {
  const denied = await denyUnlessAdmin()
  if (denied) return denied

  const companies = await prisma.company.findMany({
    orderBy: { createdAt: 'desc' },
    omit: { waAccessToken: true },
    include: {
      _count: { select: { knowledge: true, contacts: true, conversations: true } },
    },
  })
  return Response.json({ companies })
}

export async function POST(request: NextRequest) {
  const denied = await denyUnlessAdmin()
  if (denied) return denied
  try {
    const input = companyCreateSchema.parse(await request.json())

    // Ensure the slug is unique without making the user think about it.
    let slug = slugify(input.name)
    for (let i = 2; await prisma.company.findUnique({ where: { slug } }); i++) {
      slug = `${slugify(input.name)}-${i}`
    }

    const company = await prisma.company.create({
      data: { ...input, slug },
      omit: { waAccessToken: true },
    })
    return Response.json({ company }, { status: 201 })
  } catch (error) {
    return jsonError(error)
  }
}
