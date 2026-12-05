import { z } from 'zod'

const schema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.string().url(),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
})

export interface MobileEnv {
  supabaseUrl: string
  supabaseKey: string
}

function decodeBase64(b64: string): string {
  return atob(b64)
}

/** Роль из payload легаси-ключа Supabase (JWT). null, если ключ не JWT или не разбирается. */
export function jwtRole(key: string): string | null {
  const parts = key.split('.')
  if (parts.length !== 3) return null
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const payload: unknown = JSON.parse(decodeBase64(padded))
    if (payload && typeof payload === 'object' && 'role' in payload && typeof payload.role === 'string') return payload.role
    return null
  } catch {
    return null
  }
}

export function parseMobileEnv(source: Record<string, string | undefined>): MobileEnv {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    throw new Error(`Invalid app env: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`)
  }
  const key = parsed.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (key.startsWith('sb_secret_') || key.includes('service_role') || jwtRole(key) === 'service_role') {
    throw new Error('A secret / service role key must never be shipped in the app. Use the publishable key.')
  }
  return { supabaseUrl: parsed.data.EXPO_PUBLIC_SUPABASE_URL, supabaseKey: key }
}
