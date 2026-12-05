import { z } from 'zod'

const raw = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  IP_HASH_SALT: z.string().min(1),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  WAITLIST_FAKE: z.enum(['1', '0', 'true', 'false']).optional(),
  WAITLIST_BATCH_SIZE: z.coerce.number().int().positive().default(5000),
  WAITLIST_SHOW_COUNT_FROM: z.coerce.number().int().nonnegative().default(50),
  WAITLIST_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  RESEND_API_KEY: z.string().min(1).optional(),
  RESEND_FROM: z.string().min(1).optional(),
})

export type ServerEnv = {
  NODE_ENV: 'development' | 'test' | 'production'
  NEXT_PUBLIC_SITE_URL: string
  IP_HASH_SALT: string
  WAITLIST_FAKE: boolean
  WAITLIST_BATCH_SIZE: number
  WAITLIST_SHOW_COUNT_FROM: number
  WAITLIST_RATE_LIMIT_MAX: number
  supabase: { url: string; serviceRoleKey: string } | null
  email: { apiKey: string; from: string } | null
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  // Empty values (e.g. a copied .env.example with blank keys) count as unset.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''))
  const parsed = raw.safeParse(cleaned)
  if (!parsed.success) {
    throw new Error(`Invalid server env: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`)
  }
  const v = parsed.data
  const fake = v.WAITLIST_FAKE === '1' || v.WAITLIST_FAKE === 'true'
  if (fake && v.NODE_ENV === 'production') {
    throw new Error('WAITLIST_FAKE must not be enabled in production')
  }
  if (!fake && (!v.SUPABASE_URL || !v.SUPABASE_SERVICE_ROLE_KEY)) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required unless WAITLIST_FAKE=1')
  }
  return {
    NODE_ENV: v.NODE_ENV,
    NEXT_PUBLIC_SITE_URL: v.NEXT_PUBLIC_SITE_URL,
    IP_HASH_SALT: v.IP_HASH_SALT,
    WAITLIST_FAKE: fake,
    WAITLIST_BATCH_SIZE: v.WAITLIST_BATCH_SIZE,
    WAITLIST_SHOW_COUNT_FROM: v.WAITLIST_SHOW_COUNT_FROM,
    WAITLIST_RATE_LIMIT_MAX: v.WAITLIST_RATE_LIMIT_MAX,
    supabase: fake ? null : { url: v.SUPABASE_URL!, serviceRoleKey: v.SUPABASE_SERVICE_ROLE_KEY! },
    email: v.RESEND_API_KEY && v.RESEND_FROM ? { apiKey: v.RESEND_API_KEY, from: v.RESEND_FROM } : null,
  }
}

let cached: ServerEnv | null = null
export function getServerEnv(): ServerEnv {
  if (!cached) cached = parseServerEnv(process.env as Record<string, string | undefined>)
  return cached
}
