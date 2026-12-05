import { useQuery } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'

export function useItems() {
  const { items } = useRepos()
  return useQuery({ queryKey: qk.items, queryFn: () => items.list() })
}

export function useItem(id: string) {
  const { items } = useRepos()
  return useQuery({ queryKey: qk.item(id), queryFn: () => items.get(id) })
}
