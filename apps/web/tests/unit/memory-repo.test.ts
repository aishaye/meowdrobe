import { describe, it, expect } from 'vitest'
import { MemoryWaitlistRepo } from '@/lib/waitlist/memory-repo'
import type { WaitlistEntryInput } from '@/lib/waitlist/types'

const entry = (email: string, ipHash = 'ip1'): WaitlistEntryInput => ({
  email, energy: 'archival', lie: 'nothing', priority: 'styling', archetype: 'archival',
  consentAt: '2026-10-20T10:00:00.000Z', source: null, ipHash, userAgent: null,
})

describe('MemoryWaitlistRepo', () => {
  it('assigns sequential positions and batch 1 within the cap', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 2 })
    const a = await repo.insertOrGet(entry('a@x.co'))
    const b = await repo.insertOrGet(entry('b@x.co'))
    const c = await repo.insertOrGet(entry('c@x.co'))
    expect([a.row.position, b.row.position, c.row.position]).toEqual([1, 2, 3])
    expect([a.row.batch, b.row.batch, c.row.batch]).toEqual([1, 1, 2])
    expect(await repo.countBatch(1)).toBe(2)
    expect(await repo.countBatch(2)).toBe(1)
  })

  it('returns the existing row for a duplicate email without consuming a position', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const first = await repo.insertOrGet(entry('a@x.co'))
    const again = await repo.insertOrGet({ ...entry('a@x.co'), energy: 'techno' })
    expect(again.status).toBe('existing')
    expect(again.row.position).toBe(first.row.position)
    expect(again.row.energy).toBe('archival')
    const next = await repo.insertOrGet(entry('b@x.co'))
    expect(next.row.position).toBe(2)
  })

  it('handles concurrent inserts of the same email', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const [r1, r2] = await Promise.all([repo.insertOrGet(entry('race@x.co')), repo.insertOrGet(entry('race@x.co'))])
    expect(r1.row.position).toBe(r2.row.position)
    expect([r1.status, r2.status].sort()).toEqual(['created', 'existing'])
  })

  it('counts recent inserts per ip hash', async () => {
    let t = Date.parse('2026-10-20T10:00:00.000Z')
    const repo = new MemoryWaitlistRepo({ batchSize: 5000, now: () => new Date(t) })
    await repo.insertOrGet(entry('a@x.co', 'ipA'))
    t += 30 * 60_000
    await repo.insertOrGet(entry('b@x.co', 'ipA'))
    await repo.insertOrGet(entry('c@x.co', 'ipB'))
    expect(await repo.countRecentByIp('ipA', new Date(t - 60 * 60_000).toISOString())).toBe(2)
    expect(await repo.countRecentByIp('ipA', new Date(t - 10 * 60_000).toISOString())).toBe(1)
    expect(await repo.countRecentByIp('ipZ', new Date(0).toISOString())).toBe(0)
  })
})
