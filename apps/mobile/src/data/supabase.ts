import { createClient, type Session } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import type { Database } from '@meowdrobe/db'
import { parseStoredSession } from './auth'
import { env } from './env.runtime'
import { LargeSecureStore } from './secure-storage'

// Тот же ключ, что supabase-js выбирает по умолчанию (`sb-<ref>-auth-token`): задаём явно, чтобы читать
// сохранённую сессию в readStoredSession. Значение не меняется, существующие сессии сохраняются.
const AUTH_STORAGE_KEY = `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token`
const authStorage = new LargeSecureStore()

export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseKey, {
  auth: {
    storage: authStorage,
    storageKey: AUTH_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})

// Обновляем токен только пока приложение на переднем плане (рекомендация Supabase для RN).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})

/** Сохранённая сессия как есть, без обновления токена и без сети (для офлайн-старта, см. ensureSession). */
export async function readStoredSession(): Promise<Session | null> {
  try {
    return parseStoredSession(await authStorage.getItem(AUTH_STORAGE_KEY))
  } catch {
    return null
  }
}
