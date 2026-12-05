import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { DataProvider } from '@/data/DataProvider'
import { createMemoryRepos, isDuplicateError } from '@/data/repos/memory'
import { useCreateSnapshot } from '@/features/snapshots/useSnapshots'
import { usePurgeArchived } from '@/features/closet/useItemActions'
import { saveItem } from '@/features/intake/saveItem'
import { makeItem } from '@/test/fixtures'

const form = { name: 'Coat', category: 'outerwear' as const, primaryColor: null, locationId: null, brand: null, notes: null }
const image = { bytes: new Uint8Array([1]), width: 10, height: 10, contentType: 'image/jpeg' as const }

test('memory mirrors Postgres: duplicate item id, duplicate image id and duplicate upload path are rejected', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  await r.items.create({ ...form, source: 'photo', sourceSnapshotId: null }, 'fixed-id')
  await expect(r.items.create({ ...form, source: 'photo', sourceSnapshotId: null }, 'fixed-id')).rejects.toMatchObject({ code: '23505' })
  await r.items.addImage('fixed-id', { id: 'img', storagePath: 'me/items/fixed-id/img.jpg', width: 1, height: 1 })
  await expect(r.items.addImage('fixed-id', { id: 'img', storagePath: 'me/items/fixed-id/img.jpg', width: 1, height: 1 })).rejects.toMatchObject({ code: '23505' })
  await r.storage.upload('me/items/fixed-id/img.jpg', image)
  await expect(r.storage.upload('me/items/fixed-id/img.jpg', image)).rejects.toMatchObject({ statusCode: '409' })
  expect(isDuplicateError({ code: '23505' })).toBe(true)
  expect(isDuplicateError({ statusCode: '409', message: 'Duplicate' })).toBe(true)
  expect(isDuplicateError(new Error('x'))).toBe(false)
})

test('saveItem survives a lost response: the item id is client-generated and duplicates count as success', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  // Первый вызов «создал строку, но ответ потерян»: эмулируем тем, что create бросает после записи.
  const realCreate = r.items.create
  r.items.create = async (input, id) => {
    await realCreate(input, id)
    throw new Error('Network request failed')
  }
  let progress = null as null | import('@/features/intake/saveItem').SaveProgress
  try {
    await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image })
  } catch (e) {
    progress = (e as import('@/features/intake/saveItem').ItemSaveError).progress
  }
  expect(progress?.itemId).toBeTruthy()
  r.items.create = realCreate
  const item = await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image }, progress!)
  expect(r.state.items).toHaveLength(1)
  expect(item.images).toHaveLength(1)
})

test('saveItem treats a duplicate addImage as success', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  const realAdd = r.items.addImage
  r.items.addImage = async (itemId, img) => {
    await realAdd(itemId, img)
    throw new Error('Network request failed')
  }
  let progress = null as null | import('@/features/intake/saveItem').SaveProgress
  try {
    await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image })
  } catch (e) {
    progress = (e as import('@/features/intake/saveItem').ItemSaveError).progress
  }
  r.items.addImage = realAdd
  const item = await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image }, progress!)
  expect(item.images).toHaveLength(1)
  expect(r.state.objects.size).toBe(1)
})

test('listArchived returns only archived items; listOwnerPaths lists every object under the owner folder', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' }), makeItem({ id: 'b', archivedAt: '2026-01-01T00:00:00Z' })] } })
  expect((await r.items.listArchived()).map((i) => i.id)).toEqual(['b'])
  await r.storage.upload('me/items/a/1.jpg', image)
  await r.storage.upload('me/snapshots/s.jpg', image)
  expect((await r.storage.listOwnerPaths()).sort()).toEqual(['me/items/a/1.jpg', 'me/snapshots/s.jpg'])
})

test('usePurgeArchived removes only archived items whose Undo window has passed', async () => {
  const old = new Date(Date.now() - 120_000).toISOString()
  const recent = new Date(Date.now() - 30_000).toISOString()
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'old', archivedAt: old }), makeItem({ id: 'recent', archivedAt: recent })] } })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <DataProvider repos={r}>{children}</DataProvider>
    </QueryClientProvider>
  )
  await renderHook(() => usePurgeArchived(), { wrapper })
  await waitFor(() => expect(r.state.items.map((i) => i.id)).toEqual(['recent']))
})

test('usePurgeArchived keeps the tombstone row when storage.remove fails', async () => {
  const old = new Date(Date.now() - 120_000).toISOString()
  const img = { id: 'img', itemId: 'old', storagePath: 'me/items/old/img.jpg', width: 1, height: 1, sortOrder: 0 }
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'old', archivedAt: old, images: [img] })] } })
  r.failNext('storage.remove')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  const listArchived = jest.spyOn(r.items, 'listArchived')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <DataProvider repos={r}>{children}</DataProvider>
    </QueryClientProvider>
  )
  await renderHook(() => usePurgeArchived(), { wrapper })
  await waitFor(() => expect(listArchived).toHaveBeenCalled())
  await act(async () => {
    await listArchived.mock.results[0].value
  })
  expect(r.state.items.map((i) => i.id)).toEqual(['old'])
})

describe('useCreateSnapshot retries', () => {
  const place = { id: 'loc', name: 'Home', kind: 'wardrobe' as const, sortOrder: 0, createdAt: '2026-01-01T00:00:00Z' }
  const setup = () => {
    const r = createMemoryRepos({ ownerId: 'me', seed: { locations: [place] } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <DataProvider repos={r}>{children}</DataProvider>
      </QueryClientProvider>
    )
    return { r, wrapper }
  }

  test('same input after a failed create reuses the id and the upload', async () => {
    const { r, wrapper } = setup()
    const { result } = await renderHook(() => useCreateSnapshot(), { wrapper })
    r.failNext('snapshots.create')
    const input = { locationId: 'loc', note: null, image }
    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toThrow()
    })
    await act(async () => {
      await result.current.mutateAsync(input)
    })
    expect(r.state.objects.size).toBe(1)
    expect(r.state.snapshots).toHaveLength(1)
    expect(r.state.snapshots[0].storagePath).toBe(`me/snapshots/${r.state.snapshots[0].id}.jpg`)
  })

  test('different input after a failed create uploads again under a fresh id', async () => {
    const { r, wrapper } = setup()
    const { result } = await renderHook(() => useCreateSnapshot(), { wrapper })
    r.failNext('snapshots.create')
    await act(async () => {
      await expect(result.current.mutateAsync({ locationId: 'loc', note: null, image })).rejects.toThrow()
    })
    const other = { ...image, bytes: new Uint8Array([1, 2, 3]) }
    await act(async () => {
      await result.current.mutateAsync({ locationId: 'loc', note: null, image: other })
    })
    expect(r.state.objects.size).toBe(2)
    expect(r.state.snapshots).toHaveLength(1)
    expect(r.state.objects.has(r.state.snapshots[0].storagePath)).toBe(true)
    expect(r.state.objects.get(r.state.snapshots[0].storagePath)?.bytes.byteLength).toBe(3)
  })
})
