import { describe, it, expect, vi } from 'vitest'
import { buildWelcomeEmail, createWelcomeSender } from '@/lib/waitlist/email'
import type { WaitlistRow } from '@/lib/waitlist/types'

const row: WaitlistRow = {
  id: '1', position: 42, batch: 1, email: 'a@b.co', energy: 'techno', lie: 'later', priority: 'archive', archetype: 'techno',
  consentAt: '2026-10-20T10:00:00.000Z', source: null, ipHash: 'h', userAgent: null, createdAt: '2026-10-20T10:00:00.000Z',
}

describe('welcome email', () => {
  it('builds subject and body with archetype, position and privacy link', () => {
    const m = buildWelcomeEmail(row, 'https://vivie.club')
    expect(m.subject).toBe("You're in Meowdrobe Batch 01")
    expect(m.text).toContain('Future Constructor')
    expect(m.text).toContain('#42')
    expect(m.text).toContain('https://vivie.club/privacy')
    expect(m.html).not.toMatch(/<img/i)
  })

  it('sends via the provided transport', async () => {
    const send = vi.fn(async () => {})
    const sender = createWelcomeSender({ apiKey: 'k', from: 'VIVIE <hi@vivie.club>', siteUrl: 'https://vivie.club' }, send)
    await sender(row)
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ from: 'VIVIE <hi@vivie.club>', to: 'a@b.co', subject: "You're in Meowdrobe Batch 01" }))
  })

  it('rejects with a timeout when the transport never settles', async () => {
    vi.useFakeTimers()
    try {
      const send = vi.fn(() => new Promise<void>(() => {}))
      const sender = createWelcomeSender({ apiKey: 'k', from: 'VIVIE <hi@vivie.club>', siteUrl: 'https://vivie.club' }, send)
      const p = sender(row)
      const settled = vi.fn()
      p.then(settled, settled)
      await vi.advanceTimersByTimeAsync(2_900)
      expect(settled).not.toHaveBeenCalled()
      const assertion = expect(p).rejects.toThrow('resend: timeout')
      await vi.advanceTimersByTimeAsync(200)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })
})
