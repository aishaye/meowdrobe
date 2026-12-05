import type { Session } from '@supabase/supabase-js'

export interface AuthRepo {
  /** Анонимный пользователь → письмо с кодом на email (updateUser). */
  linkEmail(email: string): Promise<void>
  verifyLinkCode(email: string, code: string): Promise<void>
  /** Существующий аккаунт → письмо с кодом (signInWithOtp, без создания пользователя). */
  requestSignIn(email: string): Promise<void>
  verifySignInCode(email: string, code: string): Promise<void>
  signOut(): Promise<void>
  /** RPC delete_my_account; строки уходят каскадом. Storage чистит вызывающий до RPC. */
  deleteAccount(): Promise<void>
}

export interface AuthErrorLike {
  code?: string
  status?: number
  message?: string
}

export const AUTH_ERROR_COPY = {
  badCode: "That code didn't work. Check the email and try again",
  rateLimit: 'Too many emails sent. Try again in a minute',
  noUser: 'No account with this email yet. Link your email first',
  emailTaken: 'This email is already linked to another account. Tap “Already have an account? Sign in” to use it',
}

/** Коды Supabase Auth → текст. Всё остальное идёт через describeError. */
export function describeAuthError(e: unknown): string | null {
  const err = (e ?? {}) as AuthErrorLike
  // Неизвестный email при signInWithOtp({ shouldCreateUser: false }): GoTrue отвечает 422 otp_disabled
  // «Signups not allowed for otp». Проверяем раньше кода: это не неверный код, а отсутствие аккаунта.
  if (err.code === 'signup_disabled' || err.code === 'otp_disabled' || err.code === 'user_not_found' || /signups not allowed/i.test(err.message ?? '')) return AUTH_ERROR_COPY.noUser
  if (err.code === 'email_exists' || /already (been )?registered/i.test(err.message ?? '')) return AUTH_ERROR_COPY.emailTaken
  if (err.code === 'otp_expired' || /token has expired or is invalid/i.test(err.message ?? '')) return AUTH_ERROR_COPY.badCode
  if (err.code === 'over_email_send_rate_limit' || err.code === 'over_request_rate_limit' || err.status === 429) return AUTH_ERROR_COPY.rateLimit
  return null
}

// ---------- memory ----------

type Listener = (event: string, session: Session | null) => void

export interface MemoryUser {
  id: string
  email: string | null
  is_anonymous: boolean
}

export interface MemoryAuth {
  repo: AuthRepo
  /** Минимальный клиент для AuthProvider: getSession, signInAnonymously, onAuthStateChange, start/stopAutoRefresh. */
  client: { auth: Record<string, unknown> }
  state: { current: MemoryUser | null; users: MemoryUser[]; sent: { email: string; purpose: 'link' | 'signin' }[]; deleted: string[] }
  failNext: (method: keyof AuthRepo, error: AuthErrorLike) => void
}

export function createMemoryAuth(opts: { code?: string; linkedEmail?: string | null } = {}): MemoryAuth {
  const code = opts.code ?? '123456'
  const listeners: Listener[] = []
  let seq = 1
  const first: MemoryUser = opts.linkedEmail ? { id: 'user-1', email: opts.linkedEmail, is_anonymous: false } : { id: 'user-1', email: null, is_anonymous: true }
  const state: MemoryAuth['state'] = { current: first, users: [first], sent: [], deleted: [] }
  const failures = new Map<string, AuthErrorLike>()
  const maybeFail = (m: keyof AuthRepo) => {
    const e = failures.get(m)
    if (e) {
      failures.delete(m)
      throw e
    }
  }
  const sessionOf = (u: MemoryUser | null): Session | null => (u ? ({ user: { id: u.id, email: u.email ?? undefined, is_anonymous: u.is_anonymous } } as unknown as Session) : null)
  const emit = (event: string) => listeners.forEach((l) => l(event, sessionOf(state.current)))
  function badCode(): never {
    throw { code: 'otp_expired', message: 'Token has expired or is invalid' }
  }

  const repo: AuthRepo = {
    async linkEmail(email) {
      maybeFail('linkEmail')
      state.sent.push({ email, purpose: 'link' })
    },
    async verifyLinkCode(email, c) {
      maybeFail('verifyLinkCode')
      if (c !== code || !state.current) badCode()
      state.current.email = email
      state.current.is_anonymous = false
      emit('USER_UPDATED')
    },
    async requestSignIn(email) {
      maybeFail('requestSignIn')
      if (!state.users.some((u) => u.email === email)) throw { code: 'otp_disabled', message: 'Signups not allowed for otp' } // так отвечает GoTrue при shouldCreateUser: false
      state.sent.push({ email, purpose: 'signin' })
    },
    async verifySignInCode(email, c) {
      maybeFail('verifySignInCode')
      const user = state.users.find((u) => u.email === email)
      if (c !== code || !user) badCode()
      state.current = user!
      emit('SIGNED_IN')
    },
    async signOut() {
      maybeFail('signOut')
      state.current = null
      emit('SIGNED_OUT')
    },
    async deleteAccount() {
      maybeFail('deleteAccount')
      if (!state.current) throw { code: '28000', message: 'not authenticated' }
      state.deleted.push(state.current.id)
      state.users = state.users.filter((u) => u.id !== state.current!.id)
      state.current = null
      emit('SIGNED_OUT')
    },
  }

  const client = {
    auth: {
      getSession: async () => ({ data: { session: sessionOf(state.current) }, error: null }),
      signInAnonymously: async () => {
        const u: MemoryUser = { id: `anon-${++seq}`, email: null, is_anonymous: true }
        state.users.push(u)
        state.current = u
        return { data: { session: sessionOf(u) }, error: null }
      },
      onAuthStateChange: (cb: Listener) => {
        listeners.push(cb)
        return { data: { subscription: { unsubscribe: () => listeners.splice(listeners.indexOf(cb), 1) } } }
      },
      startAutoRefresh: () => {},
      stopAutoRefresh: () => {},
    },
  }

  return { repo, client, state, failNext: (m, e) => failures.set(m, e) }
}
