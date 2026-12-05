import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { LocationKind } from '@meowdrobe/db'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'

export function useLocations() {
  const { locations } = useRepos()
  return useQuery({ queryKey: qk.locations, queryFn: () => locations.list() })
}

export function useProfile() {
  const { profile } = useRepos()
  return useQuery({ queryKey: qk.profile, queryFn: () => profile.get() })
}

function useInvalidateWardrobe() {
  const qc = useQueryClient()
  return async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: qk.locations }), qc.invalidateQueries({ queryKey: qk.items }), qc.invalidateQueries({ queryKey: qk.snapshots }), qc.invalidateQueries({ queryKey: qk.profile })])
  }
}

export function useCreateLocation() {
  const { locations } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({ mutationFn: (input: { name: string; kind: LocationKind }) => locations.create(input), onSuccess: invalidate })
}

export function useRenameLocation() {
  const { locations } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({ mutationFn: (input: { id: string; name: string }) => locations.rename(input.id, input.name), onSuccess: invalidate })
}

export function useRemoveLocation() {
  const { locations, snapshots, storage } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({
    mutationFn: async (input: { id: string; moveItemsTo: string | null }) => {
      // Строки snapshots удаляются каскадом, файлы — нет: запоминаем пути до удаления.
      const paths = (await snapshots.list()).filter((s) => s.locationId === input.id).map((s) => s.storagePath)
      await locations.remove(input.id, input.moveItemsTo)
      if (paths.length > 0) await storage.remove(paths).catch(() => {})
    },
    onSuccess: invalidate,
  })
}

export function useSetCurrentLocation() {
  const { profile } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({ mutationFn: (locationId: string | null) => profile.setCurrentLocation(locationId), onSuccess: invalidate })
}
