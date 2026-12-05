import { createMemoryRepos } from '@/data/repos/memory'
import { makeItem, makeLocation, pickedImage } from '@/test/fixtures'

test('locations: create, unique name per owner, rename, list sorted by name', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  const a = await r.locations.create({ name: 'Berlin apartment', kind: 'wardrobe' })
  await expect(r.locations.create({ name: 'berlin apartment ', kind: 'room' })).rejects.toMatchObject({ code: '23505' })
  await r.locations.create({ name: 'Suitcase', kind: 'suitcase' })
  await r.locations.rename(a.id, 'Home')
  expect((await r.locations.list()).map((l) => l.name)).toEqual(['Home', 'Suitcase'])
})

test('removing a location moves its items and drops its snapshots', async () => {
  const home = makeLocation({ id: 'home' })
  const bag = makeLocation({ id: 'bag' })
  const r = createMemoryRepos({
    ownerId: 'me',
    seed: { locations: [home, bag], items: [makeItem({ id: 'i1', locationId: 'home' }), makeItem({ id: 'i2', locationId: 'bag' })] },
  })
  await r.snapshots.create({ id: 's1', locationId: 'home', storagePath: 'me/snapshots/s1.jpg', width: 1, height: 1, note: null })
  await r.locations.remove('home', 'bag')
  const items = await r.items.list()
  expect(items.find((i) => i.id === 'i1')?.locationId).toBe('bag')
  expect(await r.snapshots.list()).toEqual([])
  expect((await r.locations.list()).map((l) => l.id)).toEqual(['bag'])
})

test('items: create returns defaults, archive hides from list, restore brings back, remove deletes', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  const item = await r.items.create({ name: '', category: 'shoes', primaryColor: null, locationId: null, brand: null, notes: null, source: 'photo', sourceSnapshotId: null })
  expect(item.availability).toBe('available')
  expect(item.images).toEqual([])
  await r.items.archive(item.id)
  expect(await r.items.list()).toEqual([])
  expect((await r.items.get(item.id))?.archivedAt).not.toBeNull()
  await r.items.restore(item.id)
  expect((await r.items.list()).map((i) => i.id)).toEqual([item.id])
  await r.items.remove(item.id)
  expect(await r.items.get(item.id)).toBeNull()
})

test('items: list is newest first and move changes location for several ids', async () => {
  const r = createMemoryRepos({
    ownerId: 'me',
    seed: { items: [makeItem({ id: 'old', createdAt: '2026-01-01T00:00:00Z' }), makeItem({ id: 'new', createdAt: '2026-02-01T00:00:00Z' })] },
  })
  expect((await r.items.list()).map((i) => i.id)).toEqual(['new', 'old'])
  await r.items.move(['old', 'new'], 'loc-x')
  expect((await r.items.list()).every((i) => i.locationId === 'loc-x')).toBe(true)
})

test('storage: upload then signedUrls returns a url per uploaded path only', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  await r.storage.upload('me/items/i1/img1.jpg', { bytes: new Uint8Array([1]), width: 10, height: 10, contentType: 'image/jpeg' })
  const urls = await r.storage.signedUrls(['me/items/i1/img1.jpg', 'me/items/i1/missing.jpg'])
  expect(Object.keys(urls)).toEqual(['me/items/i1/img1.jpg'])
  expect(urls['me/items/i1/img1.jpg']).toMatch(/^memory:\/\//)
  await r.storage.remove(['me/items/i1/img1.jpg'])
  expect(await r.storage.signedUrls(['me/items/i1/img1.jpg'])).toEqual({})
})

test('media: queued results and prepare scales to 1600 on the long side', async () => {
  const r = createMemoryRepos({ ownerId: 'me', media: { camera: [pickedImage({ width: 3000, height: 4000 })], library: 'denied' } })
  const shot = await r.media.takePhoto()
  expect(shot.status).toBe('ok')
  if (shot.status !== 'ok') throw new Error('unreachable')
  const prepared = await r.media.prepare(shot.images[0])
  expect([prepared.width, prepared.height]).toEqual([1200, 1600])
  expect(prepared.contentType).toBe('image/jpeg')
  expect(await r.media.takePhoto()).toEqual({ status: 'cancelled' })
  expect(await r.media.pickImages(20)).toEqual({ status: 'denied' })
})

test('newId is deterministic in memory', () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  expect([r.newId(), r.newId()]).toEqual(['id-1', 'id-2'])
})
