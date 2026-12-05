import { describe, it, expect } from 'vitest'
import { waitlistRequestSchema, classifyIssue } from '@/lib/waitlist/schema'

const good = { email: 'a@b.co', consent: true, answers: { energy: 'archival', lie: 'nothing', priority: 'styling' } }

describe('waitlistRequestSchema', () => {
  it('accepts a valid request', () => {
    const r = waitlistRequestSchema.safeParse(good)
    expect(r.success).toBe(true)
  })
  it('trims and lowercases email', () => {
    const r = waitlistRequestSchema.parse({ ...good, email: '  Anna@Mail.COM ' })
    expect(r.email).toBe('anna@mail.com')
  })
  it.each(['', 'anna', 'anna@', '@mail.com', 'a b@mail.com'])('rejects email %j', (email) => {
    const r = waitlistRequestSchema.safeParse({ ...good, email })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('invalid_email')
  })
  it('requires consent === true', () => {
    const r = waitlistRequestSchema.safeParse({ ...good, consent: false })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('consent_required')
  })
  it('rejects unknown energy', () => {
    const r = waitlistRequestSchema.safeParse({ ...good, answers: { ...good.answers, energy: 'vintage' } })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('invalid_answers')
  })
  it('rejects missing answers object', () => {
    const r = waitlistRequestSchema.safeParse({ email: 'a@b.co', consent: true })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('invalid_answers')
  })
  it('caps source length and allows omission', () => {
    expect(waitlistRequestSchema.parse(good).source).toBeUndefined()
    expect(waitlistRequestSchema.safeParse({ ...good, source: 'x'.repeat(200) }).success).toBe(false)
  })
})
