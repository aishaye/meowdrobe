import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { starterIdOf } from '@/lib/item-traits'
import { starterById, starterToNewItem } from './catalog'

/**
 * Добавляет в шкаф только выбранные пользователем Starter-вещи (без автозаполнения).
 * Уже добавленные (по тегу starter:*) пропускает, поэтому повтор после сбоя не создаёт дублей.
 */
export function useAddStarterItems() {
  const repos = useRepos()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const [existing, profile] = await Promise.all([repos.items.list(), repos.profile.get().catch(() => null)])
      const owned = new Set(existing.map(starterIdOf).filter((x): x is string => x !== null))
      const locationId = profile?.currentLocationId ?? null
      let added = 0
      for (const id of ids) {
        const s = starterById(id)
        if (!s || owned.has(id)) continue
        await repos.items.create(starterToNewItem(s, locationId), repos.newId())
        owned.add(id)
        added++
      }
      return { added, skipped: ids.length - added }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.items }),
  })
}

export function useOwnedStarterIds(items: { tags: string[] }[] | undefined): Set<string> {
  return new Set((items ?? []).map(starterIdOf).filter((x): x is string => x !== null))
}
