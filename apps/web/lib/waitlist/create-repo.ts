import type { ServerEnv } from '@/lib/env'
import { MemoryWaitlistRepo } from './memory-repo'
import { SupabaseWaitlistRepo, createSupabaseServerClient } from './supabase-repo'
import type { WaitlistRepo } from './types'

const g = globalThis as unknown as { __meowdrobeRepo?: WaitlistRepo }

export function createRepo(env: ServerEnv): WaitlistRepo {
  if (g.__meowdrobeRepo) return g.__meowdrobeRepo
  let repo: WaitlistRepo
  if (env.WAITLIST_FAKE) {
    repo = new MemoryWaitlistRepo({ batchSize: env.WAITLIST_BATCH_SIZE })
  } else {
    if (!env.supabase) throw new Error('Supabase config missing while WAITLIST_FAKE is off')
    repo = new SupabaseWaitlistRepo(createSupabaseServerClient(env.supabase.url, env.supabase.serviceRoleKey), { batchSize: env.WAITLIST_BATCH_SIZE })
  }
  g.__meowdrobeRepo = repo
  return repo
}
