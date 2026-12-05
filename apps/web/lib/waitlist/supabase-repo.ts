import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { WaitlistEntryInput, WaitlistRepo, WaitlistRow } from './types'

// Narrow structural type so tests can pass a fake without the full SupabaseClient surface.
export type SupabaseLike = Pick<SupabaseClient, 'rpc' | 'from'>

type DbRow = {
  created: boolean; id: string; position: number; email: string; energy: string; lie: string; priority: string; archetype: string
  batch: number; consent_at: string; source: string | null; ip_hash: string; user_agent: string | null; created_at: string
}

function mapRow(r: DbRow): WaitlistRow {
  return {
    id: r.id,
    position: Number(r.position),
    batch: r.batch === 1 ? 1 : 2,
    email: r.email,
    energy: r.energy as WaitlistRow['energy'],
    lie: r.lie as WaitlistRow['lie'],
    priority: r.priority as WaitlistRow['priority'],
    archetype: r.archetype as WaitlistRow['archetype'],
    consentAt: new Date(r.consent_at).toISOString(),
    source: r.source,
    ipHash: r.ip_hash,
    userAgent: r.user_agent,
    createdAt: new Date(r.created_at).toISOString(),
  }
}

export class SupabaseWaitlistRepo implements WaitlistRepo {
  constructor(private readonly client: SupabaseLike, private readonly opts: { batchSize: number }) {}

  async insertOrGet(entry: WaitlistEntryInput) {
    const { data, error } = await this.client.rpc('waitlist_join', {
      p_email: entry.email,
      p_energy: entry.energy,
      p_lie: entry.lie,
      p_priority: entry.priority,
      p_archetype: entry.archetype,
      p_consent_at: entry.consentAt,
      p_source: entry.source,
      p_ip_hash: entry.ipHash,
      p_user_agent: entry.userAgent,
      p_batch_size: this.opts.batchSize,
    })
    if (error) throw new Error(`waitlist_join failed: ${error.message}`)
    const row = (data as DbRow[] | null)?.[0]
    if (!row) throw new Error('waitlist_join returned no row')
    return { status: row.created ? ('created' as const) : ('existing' as const), row: mapRow(row) }
  }

  async countBatch(batch: 1 | 2): Promise<number> {
    const { count, error } = await this.client.from('waitlist').select('id', { count: 'exact', head: true }).eq('batch', batch)
    if (error) throw new Error(`countBatch failed: ${error.message}`)
    return count ?? 0
  }

  async countRecentByIp(ipHash: string, since: string): Promise<number> {
    const { count, error } = await this.client.from('waitlist').select('id', { count: 'exact', head: true }).gte('created_at', since).eq('ip_hash', ipHash)
    if (error) throw new Error(`countRecentByIp failed: ${error.message}`)
    return count ?? 0
  }
}

export function createSupabaseServerClient(url: string, serviceRoleKey: string): SupabaseClient {
  return createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
}
