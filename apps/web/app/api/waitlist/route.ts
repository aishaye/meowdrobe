import { NextResponse } from 'next/server'
import { getServerEnv } from '@/lib/env'
import { createRepo } from '@/lib/waitlist/create-repo'
import { createWelcomeSender } from '@/lib/waitlist/email'
import { handleWaitlist } from '@/lib/waitlist/service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const env = getServerEnv()
    let body: unknown = null
    try {
      body = await req.json()
    } catch {
      body = null
    }
    const result = await handleWaitlist(
      {
        repo: createRepo(env),
        ipSalt: env.IP_HASH_SALT,
        rateLimit: { max: env.WAITLIST_RATE_LIMIT_MAX, windowMs: 3_600_000 },
        sendWelcome: env.email ? createWelcomeSender({ ...env.email, siteUrl: env.NEXT_PUBLIC_SITE_URL }) : null,
      },
      { body, forwardedFor: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent') },
    )
    return NextResponse.json(result.body, { status: result.httpStatus, headers: { 'cache-control': 'no-store' } })
  } catch (err) {
    console.error('[waitlist] request failed', err instanceof Error ? err.message : 'unknown')
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500, headers: { 'cache-control': 'no-store' } })
  }
}
