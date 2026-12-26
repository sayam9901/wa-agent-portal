import type { NextRequest } from 'next/server'
import { createSession, homePath } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { verifyPassword } from '@/lib/password'
import { jsonError, loginSchema } from '@/lib/validation'

// Slows password guessing. In memory, so it resets when the server restarts.
const MAX_FAILURES = 10
const WINDOW_MS = 15 * 60_000
const failures = new Map<string, { count: number; resetAt: number }>()

// Checked when the email is unknown, so both cases take the same time.
const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`

export async function POST(request: NextRequest) {
  try {
    const { email, password } = loginSchema.parse(await request.json())

    const now = Date.now()
    for (const [key, entry] of failures) {
      if (entry.resetAt < now) failures.delete(key)
    }
    const record = failures.get(email) ?? { count: 0, resetAt: now + WINDOW_MS }
    if (record.count >= MAX_FAILURES) {
      return Response.json(
        { error: 'Too many attempts. Try again in 15 minutes.' },
        { status: 429 },
      )
    }
    // Counted before the slow check so parallel guesses can't slip through.
    record.count++
    failures.set(email, record)

    const user = await prisma.user.findUnique({ where: { email } })
    const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH)
    if (!user || !valid) {
      return Response.json({ error: 'Wrong email or password' }, { status: 401 })
    }

    failures.delete(email)
    await createSession(user.id)
    return Response.json({ redirectTo: homePath(user) })
  } catch (error) {
    return jsonError(error)
  }
}
