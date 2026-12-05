import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { FRIENDS_PREF, parseFriends, type FriendsState } from '@/lib/friends'
import { useProfile } from '@/features/locations/useLocations'

export function useFriends() {
  const profileQ = useProfile()
  return { state: parseFriends(profileQ.data?.preferences?.[FRIENDS_PREF]), ready: profileQ.isSuccess }
}

/** Правка состояния друзей поверх свежего профиля: две быстрые правки подряд не затирают друг друга. */
export function useUpdateFriends() {
  const { profile } = useRepos()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (change: (s: FriendsState) => FriendsState) => {
      const fresh = parseFriends((await profile.get()).preferences?.[FRIENDS_PREF])
      const next = change(fresh)
      await profile.updatePreferences({ [FRIENDS_PREF]: next })
      return next
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.profile }),
  })
}
