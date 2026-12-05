import { createHash } from 'node:crypto'
import { computeArchetype, type ArchetypeKey } from '@/lib/archetype'
import { classifyIssue, waitlistRequestSchema, type WaitlistErrorCode } from './schema'
import type { WaitlistRepo, WaitlistRow } from './types'

export type WaitlistOk = { ok: true; status: 'created' | 'existing'; position: number; batch: 1 | 2; archetype: ArchetypeKey; emailSent: boolean }
export type WaitlistFail = { ok: false; error: WaitlistErrorCode }
export type WaitlistResult = { httpStatus: 200; body: WaitlistOk } | { httpStatus: 400 | 429 | 500; body: WaitlistFail }

export interface WaitlistDeps {
  repo: WaitlistRepo
  ipSalt: string
  sendWelcome?: ((row: WaitlistRow) => Promise<void>) | null
  now?: () => Date
  rateLimit?: { max: number; windowMs: number }
  log?: (level: 'info' | 'warn' | 'error', msg: string, meta?: Record<string, unknown>) => void
}

export interface WaitlistInput { body: unknown; forwardedFor: string | null; userAgent: string | null }

export function firstIp(forwardedFor: string | null): string {
  const first = (forwardedFor ?? '').split(',')[0]?.trim()
  return first ? first : 'unknown'
}

export function hashIp(ip: string, salt: string): string {
  return createHash('sha256').update(`${ip}|${salt}`).digest('hex')
}

const defaultLog: NonNullable<WaitlistDeps['log']> = (level, msg, meta) => {
  const line = `[waitlist] ${msg}${meta ? ' ' + JSON.stringify(meta) : ''}`
  if (level === 'error') console.error(line); else if (level === 'warn') console.warn(line); else console.log(line)
}

export async function handleWaitlist(deps: WaitlistDeps, input: WaitlistInput): Promise<WaitlistResult> {
  const log = deps.log ?? defaultLog
  const now = deps.now ?? (() => new Date())
  const limit = deps.rateLimit ?? { max: 5, windowMs: 3_600_000 }

  const parsed = waitlistRequestSchema.safeParse(input.body)
  if (!parsed.success) {
    return { httpStatus: 400, body: { ok: false, error: classifyIssue(parsed.error.issues) } }
  }
  const req = parsed.data
  const ipHash = hashIp(firstIp(input.forwardedFor), deps.ipSalt)

  try {
    const since = new Date(now().getTime() - limit.windowMs).toISOString()
    const recent = await deps.repo.countRecentByIp(ipHash, since)
    if (recent >= limit.max) {
      log('warn', 'rate limited', { ipHash: ipHash.slice(0, 12) })
      return { httpStatus: 429, body: { ok: false, error: 'rate_limited' } }
    }

    const archetype = computeArchetype(req.answers.energy)
    const { status, row } = await deps.repo.insertOrGet({
      email: req.email,
      energy: req.answers.energy,
      lie: req.answers.lie,
      priority: req.answers.priority,
      archetype,
      consentAt: now().toISOString(),
      source: req.source ?? null,
      ipHash,
      userAgent: input.userAgent ? input.userAgent.slice(0, 256) : null,
    })

    let emailSent = false
    if (status === 'created' && deps.sendWelcome) {
      try {
        await deps.sendWelcome(row)
        emailSent = true
      } catch (err) {
        log('error', 'welcome email failed', { position: row.position, err: err instanceof Error ? err.name : 'unknown' })
      }
    }

    log('info', status === 'created' ? 'signup created' : 'signup existing', { position: row.position, batch: row.batch, archetype: row.archetype })
    return { httpStatus: 200, body: { ok: true, status, position: row.position, batch: row.batch, archetype: row.archetype, emailSent } }
  } catch (err) {
    log('error', 'waitlist failure', { err: err instanceof Error ? err.message : String(err) })
    return { httpStatus: 500, body: { ok: false, error: 'server_error' } }
  }
}
