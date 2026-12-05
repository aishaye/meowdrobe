import AsyncStorage from '@react-native-async-storage/async-storage'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'

export const PERSIST_MAX_AGE_MS = 24 * 60 * 60 * 1000
/** Ключ AsyncStorage, под которым лежит сохранённый кэш запросов. */
export const QUERY_CACHE_KEY = 'vivie.query-cache'
const PERSISTED_ROOTS = new Set(['items', 'locations', 'snapshots', 'outfits', 'profile'])

/** Подписанные URL живут час и привязаны к сессии: их не сохраняем. Остальные чтения гардероба — да. */
export function shouldPersistQuery(queryKey: readonly unknown[]): boolean {
  const root = queryKey[0]
  return typeof root === 'string' && PERSISTED_ROOTS.has(root)
}

export function createPersistOptions(): Omit<PersistQueryClientOptions, 'queryClient'> {
  return {
    persister: createAsyncStoragePersister({ storage: AsyncStorage, key: QUERY_CACHE_KEY, throttleTime: 1000 }),
    maxAge: PERSIST_MAX_AGE_MS,
    dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && shouldPersistQuery(q.queryKey) },
    buster: 'phase1-v1',
  }
}
