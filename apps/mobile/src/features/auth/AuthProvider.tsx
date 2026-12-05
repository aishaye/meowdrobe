import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import { ensureSession, type ReadStoredSession } from '@/data/auth'

export type AuthStatus = 'loading' | 'ready' | 'error'

export interface AuthState {
  session: Session | null
  status: AuthStatus
  error: string | null
  retry: () => void
}

const AuthContext = createContext<AuthState | null>(null)

/** `readStoredSession` — чтение сохранённой сессии без сети, для офлайн-старта с истёкшим токеном (см. ensureSession). */
export function AuthProvider({ children, client, readStoredSession }: PropsWithChildren<{ client: Pick<SupabaseClient, 'auth'>; readStoredSession?: ReadStoredSession }>) {
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)
    ensureSession(client.auth, readStoredSession)
      .then((s) => {
        if (cancelled) return
        setSession(s)
        setStatus('ready')
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
        setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [client, readStoredSession, attempt])

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((event, s) => {
      // После выхода сразу заводим новую анонимную сессию.
      // SIGNED_OUT приходит и при отклонённом refresh‑токене (отозван на сервере, устройство долго офлайн):
      // по спеке (раздел 9) привязанный пользователь молча становится гостем с пустым гардеробом;
      // уведомление — отдельное решение (бэклог).
      if (event === 'SIGNED_OUT') setAttempt((n) => n + 1)
      else setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [client])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  const value = useMemo<AuthState>(() => ({ session, status, error, retry }), [session, status, error, retry])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
