import { describe, it, expect } from 'vitest'

process.env.WAITLIST_FAKE = '1'
process.env.IP_HASH_SALT = 'salt'
process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'
process.env.WAITLIST_BATCH_SIZE = '2'

const { POST } = await import('@/app/api/waitlist/route')
const { GET } = await import('@/app/api/waitlist/count/route')

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request('http://localhost/api/waitlist', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } }))

const good = (email: string) => ({ email, consent: true, answers: { energy: 'minimal', lie: 'later', priority: 'archive' } })

describe('POST /api/waitlist', () => {
  it('creates and returns the contract body', async () => {
    const res = await post(good('one@x.co'), { 'x-forwarded-for': '1.1.1.1, 10.0.0.1', 'user-agent': 'vitest' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, status: 'created', position: 1, batch: 1, archetype: 'minimal', emailSent: false })
  })
  it('returns 400 invalid_answers for a non-JSON body', async () => {
    const res = await post('not json')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ ok: false, error: 'invalid_answers' })
  })
  it('returns 400 invalid_answers for an array body', async () => {
    const res = await post([1, 2])
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ ok: false, error: 'invalid_answers' })
  })
  it('returns 400 consent_required when consent is false', async () => {
    const res = await post({ ...good('three@x.co'), consent: false }, { 'x-forwarded-for': '3.3.3.3' })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ ok: false, error: 'consent_required' })
  })
  it('returns 400 invalid_email', async () => {
    const res = await post(good('nope'))
    expect(await res.json()).toEqual({ ok: false, error: 'invalid_email' })
  })
})

describe('GET /api/waitlist/count', () => {
  it('returns taken and cap with cache headers', async () => {
    await post(good('two@x.co'), { 'x-forwarded-for': '2.2.2.2' })
    await post(good('three@x.co'), { 'x-forwarded-for': '3.3.3.3' })
    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toContain('s-maxage=60')
    const body = await res.json()
    expect(body.cap).toBe(2)
    expect(body.taken).toBe(2)
  })
})
