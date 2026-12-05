import { describe, it, expect } from 'vitest'
import { parseServerEnv } from '@/lib/env'

const base = {
  NEXT_PUBLIC_SITE_URL: 'https://vivie.club',
  IP_HASH_SALT: 'salt',
}

describe('parseServerEnv', () => {
  it('accepts fake mode without supabase keys', () => {
    const env = parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'development' })
    expect(env.WAITLIST_FAKE).toBe(true)
    expect(env.WAITLIST_BATCH_SIZE).toBe(5000)
    expect(env.WAITLIST_SHOW_COUNT_FROM).toBe(50)
    expect(env.WAITLIST_RATE_LIMIT_MAX).toBe(5)
  })

  it('coerces WAITLIST_RATE_LIMIT_MAX', () => {
    const env = parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'test', WAITLIST_RATE_LIMIT_MAX: '1000' })
    expect(env.WAITLIST_RATE_LIMIT_MAX).toBe(1000)
    expect(() => parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'test', WAITLIST_RATE_LIMIT_MAX: '0' })).toThrow(/WAITLIST_RATE_LIMIT_MAX/)
  })

  it('requires supabase keys when not fake', () => {
    expect(() => parseServerEnv({ ...base, NODE_ENV: 'production' })).toThrow(/SUPABASE_URL/)
  })

  it('rejects fake mode in production', () => {
    expect(() => parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'production' })).toThrow(/WAITLIST_FAKE/)
  })

  it('enables email only when both resend vars are set', () => {
    const env = parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'test', RESEND_API_KEY: 're_x' })
    expect(env.email).toBeNull()
    const env2 = parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'test', RESEND_API_KEY: 're_x', RESEND_FROM: 'VIVIE <hi@vivie.club>' })
    expect(env2.email).toEqual({ apiKey: 're_x', from: 'VIVIE <hi@vivie.club>' })
  })

  it('treats empty strings (as copied from .env.example) as unset', () => {
    const env = parseServerEnv({
      ...base, WAITLIST_FAKE: '1', NODE_ENV: 'development',
      SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '', RESEND_API_KEY: '', RESEND_FROM: '',
    })
    expect(env.supabase).toBeNull()
    expect(env.email).toBeNull()
  })
})
