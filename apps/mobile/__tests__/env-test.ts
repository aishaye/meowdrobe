import { parseMobileEnv } from '@/data/env'

test('parses url and key', () => {
  const env = parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })
  expect(env.supabaseUrl).toBe('http://127.0.0.1:54321')
  expect(env.supabaseKey).toBe('sb_publishable_x')
})

test('fails loudly when the key is missing', () => {
  expect(() => parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' })).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/)
})

test('refuses a service role key in the app', () => {
  expect(() => parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://x', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' })).toThrow(/secret/i)
})

const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const legacyKey = (role: string) =>
  `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ iss: 'supabase', role, iat: 1 })}.sig`

test('refuses a legacy service_role JWT', () => {
  expect(() => parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://x', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: legacyKey('service_role') })).toThrow(/secret/i)
})

test('accepts a legacy anon JWT', () => {
  const key = legacyKey('anon')
  expect(parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://x', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key }).supabaseKey).toBe(key)
})
