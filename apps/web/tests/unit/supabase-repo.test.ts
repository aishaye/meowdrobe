import { describe, it, expect, vi } from 'vitest'
import { SupabaseWaitlistRepo, type SupabaseLike } from '@/lib/waitlist/supabase-repo'

const dbRow = {
  created: true, id: 'uuid-1', position: 7, email: 'a@b.co', energy: 'archival', lie: 'nothing', priority: 'styling',
  archetype: 'archival', batch: 1, consent_at: '2026-10-20T10:00:00+00:00', source: null, ip_hash: 'h', user_agent: 'ua',
  created_at: '2026-10-20T10:00:01+00:00',
}

function fakeClient(overrides: Partial<SupabaseLike> = {}): SupabaseLike & { rpc: ReturnType<typeof vi.fn> } {
  const rpc = vi.fn(async () => ({ data: [dbRow], error: null }))
  const from = vi.fn(() => ({
    select: () => ({
      eq: async () => ({ count: 3, error: null }),
      gte: () => ({ eq: async () => ({ count: 2, error: null }) }),
    }),
  }))
  return { rpc, from, ...overrides } as unknown as SupabaseLike & { rpc: ReturnType<typeof vi.fn> }
}

const entry = {
  email: 'a@b.co', energy: 'archival' as const, lie: 'nothing' as const, priority: 'styling' as const, archetype: 'archival' as const,
  consentAt: '2026-10-20T10:00:00.000Z', source: null, ipHash: 'h', userAgent: 'ua',
}

describe('SupabaseWaitlistRepo', () => {
  it('calls waitlist_join with snake_case params and maps the row', async () => {
    const client = fakeClient()
    const repo = new SupabaseWaitlistRepo(client, { batchSize: 5000 })
    const r = await repo.insertOrGet(entry)
    expect(client.rpc).toHaveBeenCalledWith('waitlist_join', {
      p_email: 'a@b.co', p_energy: 'archival', p_lie: 'nothing', p_priority: 'styling', p_archetype: 'archival',
      p_consent_at: '2026-10-20T10:00:00.000Z', p_source: null, p_ip_hash: 'h', p_user_agent: 'ua', p_batch_size: 5000,
    })
    expect(r.status).toBe('created')
    expect(r.row).toMatchObject({ id: 'uuid-1', position: 7, batch: 1, email: 'a@b.co', ipHash: 'h', userAgent: 'ua' })
    expect(r.row.createdAt).toBe(new Date('2026-10-20T10:00:01+00:00').toISOString())
  })

  it('maps created=false to existing', async () => {
    const client = fakeClient({ rpc: vi.fn(async () => ({ data: [{ ...dbRow, created: false }], error: null })) } as never)
    const r = await new SupabaseWaitlistRepo(client, { batchSize: 5000 }).insertOrGet(entry)
    expect(r.status).toBe('existing')
  })

  it('throws on rpc error or empty data', async () => {
    const bad = fakeClient({ rpc: vi.fn(async () => ({ data: null, error: { message: 'boom' } })) } as never)
    await expect(new SupabaseWaitlistRepo(bad, { batchSize: 5000 }).insertOrGet(entry)).rejects.toThrow(/boom/)
    const empty = fakeClient({ rpc: vi.fn(async () => ({ data: [], error: null })) } as never)
    await expect(new SupabaseWaitlistRepo(empty, { batchSize: 5000 }).insertOrGet(entry)).rejects.toThrow(/no row/i)
  })

  it('counts batch and recent by ip', async () => {
    const repo = new SupabaseWaitlistRepo(fakeClient(), { batchSize: 5000 })
    expect(await repo.countBatch(1)).toBe(3)
    expect(await repo.countRecentByIp('h', '2026-10-20T09:00:00.000Z')).toBe(2)
  })
})
