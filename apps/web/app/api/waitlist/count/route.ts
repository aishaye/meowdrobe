import { NextResponse } from 'next/server'
import { getServerEnv } from '@/lib/env'
import { createRepo } from '@/lib/waitlist/create-repo'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  let cap = 0
  try {
    const env = getServerEnv()
    cap = env.WAITLIST_BATCH_SIZE
    const taken = await createRepo(env).countBatch(1)
    return NextResponse.json({ taken, cap }, { headers: { 'cache-control': 's-maxage=60, stale-while-revalidate=300' } })
  } catch (err) {
    console.error('[waitlist] count failed', err instanceof Error ? err.message : 'unknown')
    return NextResponse.json({ taken: 0, cap }, { status: 500, headers: { 'cache-control': 'no-store' } })
  }
}
