import { createMemoryRepos } from '@/data/repos/memory'
import { makeItem } from '@/test/fixtures'

test('outfits: create, list newest first, update items and name, remove', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' }), makeItem({ id: 'b' })] } })
  const o1 = await r.outfits.create({ name: 'Monday', notes: null, itemIds: ['a'] }, 'o1')
  const o2 = await r.outfits.create({ name: '', notes: 'rain', itemIds: ['a', 'b'] }, 'o2')
  expect([o1.id, o2.id]).toEqual(['o1', 'o2'])
  expect((await r.outfits.list()).map((o) => o.id)).toEqual([o2.id, o1.id])
  const updated = await r.outfits.update(o1.id, { name: 'Tuesday', notes: null, itemIds: ['b'] })
  expect(updated).toMatchObject({ name: 'Tuesday', itemIds: ['b'] })
  expect((await r.outfits.get(o1.id))?.itemIds).toEqual(['b'])
  await r.outfits.remove(o1.id)
  expect(await r.outfits.get(o1.id)).toBeNull()
})

test('outfits: referencing an item that does not belong to the owner is rejected with 42501, removing an item drops it from outfits', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' })] } })
  await expect(r.outfits.create({ name: '', notes: null, itemIds: ['ghost'] }, 'g')).rejects.toMatchObject({ code: '42501' })
  const o = await r.outfits.create({ name: '', notes: null, itemIds: ['a'] }, 'o')
  await r.items.remove('a')
  expect((await r.outfits.get(o.id))?.itemIds).toEqual([])
})

test('outfits: create with the same id twice is one outfit (retry after a lost response), like the save_outfit upsert', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' }), makeItem({ id: 'b' })] } })
  await r.outfits.create({ name: 'Monday', notes: null, itemIds: ['a'] }, 'same')
  const again = await r.outfits.create({ name: 'Monday', notes: 'rain', itemIds: ['a', 'b'] }, 'same')
  expect(r.state.outfits).toHaveLength(1)
  expect(again).toMatchObject({ id: 'same', notes: 'rain', itemIds: ['a', 'b'] })
})

test('outfits: update of a missing id creates the outfit with the given items (upsert like save_outfit)', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' })] } })
  const o = await r.outfits.update('gone', { name: 'Back', notes: null, itemIds: ['a'] })
  expect(o).toMatchObject({ id: 'gone', name: 'Back', itemIds: ['a'] })
  expect(r.state.outfits).toHaveLength(1)
})

test('outfits: a rejected item set leaves nothing behind (atomic like the RPC); retry with the same id creates one outfit', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' })] } })
  await expect(r.outfits.create({ name: 'Trip', notes: null, itemIds: ['ghost'] }, 'o')).rejects.toMatchObject({ code: '42501' })
  expect(r.state.outfits).toHaveLength(0)
  await r.outfits.create({ name: 'Trip', notes: null, itemIds: ['a'] }, 'o')
  expect(r.state.outfits).toHaveLength(1)
  expect(r.state.outfits[0].itemIds).toEqual(['a'])
})

test('outfits: failNext("outfits.save") fails before anything is written', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' })] } })
  r.failNext('outfits.save')
  await expect(r.outfits.create({ name: 'Trip', notes: null, itemIds: ['a'] }, 'o')).rejects.toThrow()
  expect(r.state.outfits).toHaveLength(0)
  await r.outfits.create({ name: 'Trip', notes: null, itemIds: ['a'] }, 'o')
  r.failNext('outfits.save')
  await expect(r.outfits.update('o', { name: 'Changed', notes: null, itemIds: [] })).rejects.toThrow()
  expect(r.state.outfits[0]).toMatchObject({ name: 'Trip', itemIds: ['a'] })
})
