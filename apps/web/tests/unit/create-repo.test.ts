import { describe, it, expect, beforeEach } from 'vitest'
import { createRepo } from '@/lib/waitlist/create-repo'
import { MemoryWaitlistRepo } from '@/lib/waitlist/memory-repo'
import type { ServerEnv } from '@/lib/env'

const env = (over: Partial<ServerEnv>): ServerEnv => ({
  NODE_ENV: 'test', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000', IP_HASH_SALT: 's', WAITLIST_FAKE: true,
  WAITLIST_BATCH_SIZE: 5000, WAITLIST_SHOW_COUNT_FROM: 50, WAITLIST_RATE_LIMIT_MAX: 5, supabase: null, email: null, ...over,
})

describe('createRepo', () => {
  // The factory caches the repo on globalThis; reset it so tests do not leak into each other.
  beforeEach(() => { delete (globalThis as { __meowdrobeRepo?: unknown }).__meowdrobeRepo })

  it('returns a singleton memory repo in fake mode', () => {
    const a = createRepo(env({}))
    const b = createRepo(env({}))
    expect(a).toBeInstanceOf(MemoryWaitlistRepo)
    expect(a).toBe(b)
  })
  it('throws when not fake and supabase config is missing', () => {
    expect(() => createRepo(env({ WAITLIST_FAKE: false, supabase: null }))).toThrow(/supabase/i)
  })
})
