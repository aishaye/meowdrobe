import { createMemoryRepos } from '@/data/repos/memory'
import { ItemSaveError, saveItem } from '@/features/intake/saveItem'

const form = { name: 'Coat', category: 'outerwear' as const, primaryColor: null, locationId: null, brand: null, notes: null }
const image = { bytes: new Uint8Array([1, 2]), width: 1200, height: 1600, contentType: 'image/jpeg' as const }

test('creates the item, uploads the photo under the owner folder and links it', async () => {
  const repos = createMemoryRepos({ ownerId: 'me' })
  const item = await saveItem(repos, { form, source: 'photo', sourceSnapshotId: null, image })
  expect(item.images).toHaveLength(1)
  expect(item.images[0].storagePath).toBe(`me/items/${item.id}/${item.images[0].id}.jpg`)
  expect(repos.state.objects.has(item.images[0].storagePath)).toBe(true)
})

test('upload failure keeps the created item and a retry with the progress does not create a second one', async () => {
  const repos = createMemoryRepos({ ownerId: 'me' })
  repos.failNext('storage.upload', 'Network request failed')
  let progress: ItemSaveError['progress'] | null = null
  try {
    await saveItem(repos, { form, source: 'photo', sourceSnapshotId: null, image })
  } catch (e) {
    expect(e).toBeInstanceOf(ItemSaveError)
    progress = (e as ItemSaveError).progress
    expect((e as ItemSaveError).message).toBe("You're offline. Try again when you're back online")
  }
  expect(progress?.itemId).toBeTruthy()
  expect(repos.state.items).toHaveLength(1)
  const item = await saveItem(repos, { form, source: 'photo', sourceSnapshotId: null, image }, progress!)
  expect(repos.state.items).toHaveLength(1)
  expect(item.id).toBe(progress!.itemId)
  expect(item.images).toHaveLength(1)
})

test('without a photo only the row is created with the given source', async () => {
  const repos = createMemoryRepos({ ownerId: 'me' })
  const item = await saveItem(repos, { form, source: 'manual', sourceSnapshotId: null, image: null })
  expect(item.source).toBe('manual')
  expect(repos.state.objects.size).toBe(0)
})

test('retry applies form edits made after the failed save to the same item', async () => {
  const repos = createMemoryRepos({ ownerId: 'me' })
  repos.failNext('storage.upload', 'Network request failed')
  let progress: ItemSaveError['progress'] | null = null
  try {
    await saveItem(repos, { form, source: 'photo', sourceSnapshotId: null, image })
  } catch (e) {
    progress = (e as ItemSaveError).progress
  }
  const item = await saveItem(repos, { form: { ...form, category: 'shoes' }, source: 'photo', sourceSnapshotId: null, image }, progress!)
  expect(repos.state.items).toHaveLength(1)
  expect(item.category).toBe('shoes')
  expect(repos.state.items[0].category).toBe('shoes')
})
