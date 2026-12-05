import { useQueries } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'

const FIFTY_FIVE_MINUTES = 55 * 60 * 1000

/** Подписанные URL по одному на путь: кэш живёт на уровне пути, батч делает loader. */
export function useSignedUrls(paths: string[]): Record<string, string> {
  const { signedUrls } = useRepos()
  const unique = [...new Set(paths)]
  const results = useQueries({
    queries: unique.map((path) => ({
      queryKey: qk.signedUrl(path),
      // react-query запрещает undefined в data: отсутствующий объект кодируем как null.
      queryFn: async () => (await signedUrls.load(path)) ?? null,
      staleTime: FIFTY_FIVE_MINUTES,
      gcTime: FIFTY_FIVE_MINUTES,
    })),
  })
  const out: Record<string, string> = {}
  results.forEach((r, i) => {
    if (r.data) out[unique[i]] = r.data
  })
  return out
}
