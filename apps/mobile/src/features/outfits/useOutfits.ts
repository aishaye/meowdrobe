import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { NewOutfit } from '@/data/types'

export function useOutfits() {
  const { outfits } = useRepos()
  return useQuery({ queryKey: qk.outfits, queryFn: () => outfits.list() })
}

export function useOutfit(id: string) {
  const { outfits } = useRepos()
  return useQuery({ queryKey: qk.outfit(id), queryFn: () => outfits.get(id) })
}

function useInvalidateOutfits() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: qk.outfits })
}

/** `id` — из repos.newId(), один на сборку: повтор Save после сбоя не создаёт дубль. */
export function useCreateOutfit() {
  const { outfits } = useRepos()
  const invalidate = useInvalidateOutfits()
  return useMutation({ mutationFn: (v: { id: string; input: NewOutfit }) => outfits.create(v.input, v.id), onSuccess: invalidate })
}

export function useUpdateOutfit() {
  const { outfits } = useRepos()
  const invalidate = useInvalidateOutfits()
  return useMutation({ mutationFn: (v: { id: string; input: NewOutfit }) => outfits.update(v.id, v.input), onSuccess: invalidate })
}

export function useRemoveOutfit() {
  const { outfits } = useRepos()
  const invalidate = useInvalidateOutfits()
  return useMutation({ mutationFn: (id: string) => outfits.remove(id), onSuccess: invalidate })
}
