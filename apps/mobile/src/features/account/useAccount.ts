import { useAuth } from '@/features/auth/AuthProvider'

export const ACCOUNT_REMINDER_THRESHOLD = 5

export function useAccount(): { isAnonymous: boolean; email: string | null; userId: string | null } {
  const { session } = useAuth()
  const user = session?.user
  return { isAnonymous: user ? Boolean(user.is_anonymous) : true, email: user?.email ?? null, userId: user?.id ?? null }
}
