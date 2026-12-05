import AsyncStorage from '@react-native-async-storage/async-storage'
import { QueryClient } from '@tanstack/react-query'
import { CACHE_OWNER_KEY } from '@/data/local-flags'
import { clearCacheOnOwnerChange, ensureCacheOwner, resetOwnerTracking } from '@/data/owner-cache'
import { QUERY_CACHE_KEY } from '@/data/persist'

beforeEach(async () => {
  resetOwnerTracking()
  await AsyncStorage.clear()
})

function cacheWithItems() {
  // gcTime: Infinity — без таймеров сборки мусора, иначе Jest не завершается.
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  qc.setQueryData(['items'], [{ id: 'i1' }])
  return qc
}

test('cache survives for the same owner and is cleared when the owner changes', () => {
  const qc = cacheWithItems()
  clearCacheOnOwnerChange(qc, 'a')
  expect(qc.getQueryData(['items'])).toEqual([{ id: 'i1' }])
  clearCacheOnOwnerChange(qc, 'a')
  expect(qc.getQueryData(['items'])).toEqual([{ id: 'i1' }])
  clearCacheOnOwnerChange(qc, 'b')
  expect(qc.getQueryData(['items'])).toBeUndefined()
})

test('restored cache of another owner: stored owner differs → cache cleared, persisted copy removed, owner rewritten', async () => {
  await AsyncStorage.setItem(CACHE_OWNER_KEY, 'x')
  await AsyncStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{}}')
  const qc = cacheWithItems()
  await ensureCacheOwner(qc, 'y')
  expect(qc.getQueryData(['items'])).toBeUndefined()
  expect(await AsyncStorage.getItem(QUERY_CACHE_KEY)).toBeNull()
  expect(await AsyncStorage.getItem(CACHE_OWNER_KEY)).toBe('y')
  // Владелец закреплён: синхронный трекер больше не чистит для него.
  qc.setQueryData(['items'], [{ id: 'i2' }])
  clearCacheOnOwnerChange(qc, 'y')
  expect(qc.getQueryData(['items'])).toEqual([{ id: 'i2' }])
})

test('same stored owner → cache kept', async () => {
  await AsyncStorage.setItem(CACHE_OWNER_KEY, 'x')
  await AsyncStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{}}')
  const qc = cacheWithItems()
  await ensureCacheOwner(qc, 'x')
  expect(qc.getQueryData(['items'])).toEqual([{ id: 'i1' }])
  expect(await AsyncStorage.getItem(QUERY_CACHE_KEY)).not.toBeNull()
  expect(await AsyncStorage.getItem(CACHE_OWNER_KEY)).toBe('x')
})

test('no stored owner (first launch after an update) → cache cleared, persisted copy removed, owner written', async () => {
  await AsyncStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{}}')
  const qc = cacheWithItems()
  await ensureCacheOwner(qc, 'x')
  expect(qc.getQueryData(['items'])).toBeUndefined()
  expect(await AsyncStorage.getItem(QUERY_CACHE_KEY)).toBeNull()
  expect(await AsyncStorage.getItem(CACHE_OWNER_KEY)).toBe('x')
})

test('unreadable owner record is treated as a mismatch', async () => {
  const qc = cacheWithItems()
  const storage = { getItem: jest.fn().mockRejectedValue(new Error('io')), setItem: jest.fn().mockResolvedValue(undefined), removeItem: jest.fn().mockResolvedValue(undefined) }
  await ensureCacheOwner(qc, 'x', { storage })
  expect(qc.getQueryData(['items'])).toBeUndefined()
  expect(storage.setItem).toHaveBeenCalledWith(CACHE_OWNER_KEY, 'x')
})

test('in-process switch already handled by the tracker: no second clear, persisted copy of the old owner removed', async () => {
  await AsyncStorage.setItem(CACHE_OWNER_KEY, 'a')
  const qc = cacheWithItems()
  await ensureCacheOwner(qc, 'a')
  clearCacheOnOwnerChange(qc, 'b')
  qc.setQueryData(['items'], [{ id: 'b1' }])
  await AsyncStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{}}')
  await ensureCacheOwner(qc, 'b')
  expect(qc.getQueryData(['items'])).toEqual([{ id: 'b1' }])
  expect(await AsyncStorage.getItem(QUERY_CACHE_KEY)).toBeNull()
  expect(await AsyncStorage.getItem(CACHE_OWNER_KEY)).toBe('b')
})

test('a stale check (owner already changed) does nothing', async () => {
  await AsyncStorage.setItem(CACHE_OWNER_KEY, 'a')
  const qc = cacheWithItems()
  await ensureCacheOwner(qc, 'z', { isCurrent: () => false })
  expect(qc.getQueryData(['items'])).toEqual([{ id: 'i1' }])
  expect(await AsyncStorage.getItem(CACHE_OWNER_KEY)).toBe('a')
})
