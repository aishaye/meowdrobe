import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@meowdrobe/db'
import type { AuthRepo } from './auth'

function fail(error: { code?: string; message: string; status?: number } | null): never {
  throw error ?? new Error('Unknown auth error')
}

export function createSupabaseAuth(client: SupabaseClient<Database>): AuthRepo {
  return {
    async linkEmail(email) {
      const { error } = await client.auth.updateUser({ email })
      if (error) fail(error)
    },
    async verifyLinkCode(email, token) {
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email_change' })
      if (error) fail(error)
    },
    async requestSignIn(email) {
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
      if (error) fail(error)
    },
    async verifySignInCode(email, token) {
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email' })
      if (error) fail(error)
    },
    async signOut() {
      // Только это устройство. auth-js (scope local) удаляет локальную сессию до запроса на отзыв токена,
      // поэтому сетевая ошибка означает лишь «сервер не узнал»: устройство уже вышло, SIGNED_OUT отправлен.
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error && !isAuthRetryableFetchError(error)) fail(error)
    },
    async deleteAccount() {
      const { error } = await client.rpc('delete_my_account')
      if (error) fail(error)
      // Пользователь удалён на сервере; локально сбрасываем сессию, чтобы AuthProvider получил SIGNED_OUT
      // и создал новую анонимную. Ошибку (в том числе брошенную подписчиком SIGNED_OUT) игнорируем:
      // данные уже удалены, серверной сессии нет, а сообщать об ошибке после удаления — вводить в заблуждение.
      try {
        await client.auth.signOut({ scope: 'local' })
      } catch {
        // см. выше
      }
    },
  }
}
