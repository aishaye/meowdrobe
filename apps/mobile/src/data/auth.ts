import { isAuthRetryableFetchError, type Session, type SupabaseClient } from '@supabase/supabase-js'

export type AuthClient = Pick<SupabaseClient['auth'], 'getSession' | 'signInAnonymously' | 'onAuthStateChange'>

/** Читает сессию, сохранённую auth-js, без обращения к сети. */
export type ReadStoredSession = () => Promise<Session | null>

/**
 * Возвращает сохранённую сессию или создаёт анонимную. Бросает Error с текстом Supabase.
 *
 * Офлайн-старт: если access-токен истёк, auth-js пытается обновить его при getSession(); при сетевом сбое
 * он возвращает `{ session: null, error: AuthRetryableFetchError }`, но сессию в storage не удаляет.
 * Тогда отдаём эту сохранённую (просроченную) сессию: владелец известен, кэш читается, запись ответит
 * «You're offline», а с появлением сети auth-js обновит токен (TOKEN_REFRESHED). Остальные ошибки не глушим.
 */
export async function ensureSession(auth: AuthClient, readStoredSession?: ReadStoredSession): Promise<Session> {
  const { data, error } = await auth.getSession()
  if (error) {
    if (isAuthRetryableFetchError(error) && readStoredSession) {
      const stored = await readStoredSession().catch(() => null)
      if (stored) return stored
    }
    throw new Error(error.message)
  }
  if (data.session) return data.session
  const anon = await auth.signInAnonymously()
  if (anon.error) throw new Error(anon.error.message)
  if (!anon.data.session) throw new Error('Anonymous sign-in returned no session')
  return anon.data.session
}

/** Разбирает значение из storage auth-js (то же условие, что `_isValidSession`, плюс user.id). */
export function parseStoredSession(raw: string | null): Session | null {
  if (!raw) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!value || typeof value !== 'object') return null
  const s = value as Partial<Session>
  if (typeof s.access_token !== 'string' || typeof s.refresh_token !== 'string' || typeof s.expires_at !== 'number') return null
  if (!s.user || typeof s.user.id !== 'string') return null
  return value as Session
}
