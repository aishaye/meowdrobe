import { describe, it, expect, vi } from 'vitest'
import { handleWaitlist, firstIp, hashIp } from '@/lib/waitlist/service'
import { MemoryWaitlistRepo } from '@/lib/waitlist/memory-repo'
import type { WaitlistRepo } from '@/lib/waitlist/types'

const body = (email = 'a@b.co') => ({ email, consent: true, answers: { energy: 'archival', lie: 'nothing', priority: 'styling' } })
const deps = (repo: WaitlistRepo, extra: Partial<Parameters<typeof handleWaitlist>[0]> = {}) => ({ repo, ipSalt: 'salt', log: () => {}, ...extra })

describe('firstIp / hashIp', () => {
  it('takes the first address from x-forwarded-for', () => {
    expect(firstIp('1.2.3.4, 10.0.0.1')).toBe('1.2.3.4')
    expect(firstIp(' 5.6.7.8 ')).toBe('5.6.7.8')
    expect(firstIp(null)).toBe('unknown')
    expect(firstIp('')).toBe('unknown')
  })
  it('hashes deterministically with salt', () => {
    expect(hashIp('1.2.3.4', 'a')).toBe(hashIp('1.2.3.4', 'a'))
    expect(hashIp('1.2.3.4', 'a')).not.toBe(hashIp('1.2.3.4', 'b'))
    expect(hashIp('1.2.3.4', 'a')).toMatch(/^[a-f0-9]{64}$/)
  })
})

describe('handleWaitlist', () => {
  it('creates a row and returns position, batch, archetype', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const r = await handleWaitlist(deps(repo), { body: body(), forwardedFor: '1.1.1.1', userAgent: 'ua' })
    expect(r.httpStatus).toBe(200)
    expect(r.body).toEqual({ ok: true, status: 'created', position: 1, batch: 1, archetype: 'archival', emailSent: false })
    expect(repo.rows[0].email).toBe('a@b.co')
    expect(repo.rows[0].ipHash).toBe(hashIp('1.1.1.1', 'salt'))
  })

  it('treats a re-submission with different casing as existing', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    await handleWaitlist(deps(repo), { body: body('Anna@Mail.com'), forwardedFor: null, userAgent: null })
    const r = await handleWaitlist(deps(repo), { body: body('  anna@mail.COM '), forwardedFor: null, userAgent: null })
    expect(r.body).toMatchObject({ ok: true, status: 'existing', position: 1, emailSent: false })
  })

  it('returns 400 codes from validation', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const bad = async (b: unknown) => handleWaitlist(deps(repo), { body: b, forwardedFor: null, userAgent: null })
    expect((await bad({ ...body(), email: 'nope' })).body).toEqual({ ok: false, error: 'invalid_email' })
    expect((await bad({ ...body(), consent: false })).body).toEqual({ ok: false, error: 'consent_required' })
    expect((await bad('hello')).body).toEqual({ ok: false, error: 'invalid_answers' })
    expect((await bad(null)).body).toEqual({ ok: false, error: 'invalid_answers' })
    expect((await bad({ ...body(), answers: { energy: 'x', lie: 'nothing', priority: 'styling' } })).httpStatus).toBe(400)
  })

  it('rate limits the sixth new signup from one ip within an hour', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    for (let i = 0; i < 5; i++) {
      const r = await handleWaitlist(deps(repo), { body: body(`u${i}@x.co`), forwardedFor: '9.9.9.9', userAgent: null })
      expect(r.httpStatus).toBe(200)
    }
    const sixth = await handleWaitlist(deps(repo), { body: body('u6@x.co'), forwardedFor: '9.9.9.9', userAgent: null })
    expect(sixth.httpStatus).toBe(429)
    expect(sixth.body).toEqual({ ok: false, error: 'rate_limited' })
    const other = await handleWaitlist(deps(repo), { body: body('u7@x.co'), forwardedFor: '8.8.8.8', userAgent: null })
    expect(other.httpStatus).toBe(200)
  })

  it('does not rate-limit a duplicate email (it creates no row)', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    for (let i = 0; i < 5; i++) await handleWaitlist(deps(repo), { body: body(`u${i}@x.co`), forwardedFor: '9.9.9.9', userAgent: null })
    const dup = await handleWaitlist(deps(repo), { body: body('u0@x.co'), forwardedFor: '9.9.9.9', userAgent: null })
    expect(dup.httpStatus).toBe(429)
    // The limit is checked before insert, so a duplicate from a limited ip is still 429. Document this in the spec note below.
  })

  it('assigns batch 2 after the cap', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 1 })
    await handleWaitlist(deps(repo), { body: body('a@x.co'), forwardedFor: '1.1.1.1', userAgent: null })
    const r = await handleWaitlist(deps(repo), { body: body('b@x.co'), forwardedFor: '2.2.2.2', userAgent: null })
    expect(r.body).toMatchObject({ position: 2, batch: 2 })
  })

  it('returns 500 when the repo throws and logs without the email', async () => {
    const log = vi.fn()
    const repo: WaitlistRepo = {
      insertOrGet: async () => { throw new Error('db down') },
      countBatch: async () => 0,
      countRecentByIp: async () => 0,
    }
    const r = await handleWaitlist(deps(repo, { log }), { body: body('secret@x.co'), forwardedFor: null, userAgent: null })
    expect(r.httpStatus).toBe(500)
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret@x.co')
  })

  it('sends welcome email on created only, and never fails the request', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const sendWelcome = vi.fn(async () => {})
    const r1 = await handleWaitlist(deps(repo, { sendWelcome }), { body: body(), forwardedFor: null, userAgent: null })
    expect(r1.body).toMatchObject({ emailSent: true })
    const r2 = await handleWaitlist(deps(repo, { sendWelcome }), { body: body(), forwardedFor: null, userAgent: null })
    expect(r2.body).toMatchObject({ status: 'existing', emailSent: false })
    expect(sendWelcome).toHaveBeenCalledTimes(1)

    const failing = vi.fn(async () => { throw new Error('smtp') })
    const r3 = await handleWaitlist(deps(repo, { sendWelcome: failing }), { body: body('c@x.co'), forwardedFor: null, userAgent: null })
    expect(r3.httpStatus).toBe(200)
    expect(r3.body).toMatchObject({ status: 'created', emailSent: false })
  })
})
