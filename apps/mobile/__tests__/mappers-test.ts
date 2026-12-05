import { rowToItem, rowToLocation, rowToProfile, rowToSnapshot } from '@/data/repos/mappers'

test('rowToItem narrows enums, defaults arrays and sorts images by sort_order', () => {
  const item = rowToItem({
    id: 'i1',
    owner_id: 'u1',
    location_id: null,
    name: 'Coat',
    category: 'outerwear',
    subcategory: null,
    primary_color: 'black',
    colors: [],
    seasons: [],
    material: null,
    brand: null,
    availability: 'available',
    source: 'photo',
    source_snapshot_id: null,
    purchased_on: null,
    notes: null,
    tags: ['warm'],
    favorite: false,
    archived_at: null,
    created_at: '2026-11-10T10:00:00+00:00',
    updated_at: '2026-11-10T10:00:00+00:00',
    item_images: [
      { id: 'b', item_id: 'i1', owner_id: 'u1', storage_path: 'u1/items/i1/b.jpg', width: 1, height: 1, sort_order: 1, created_at: 'x' },
      { id: 'a', item_id: 'i1', owner_id: 'u1', storage_path: 'u1/items/i1/a.jpg', width: 1, height: 1, sort_order: 0, created_at: 'x' },
    ],
  })
  expect(item.category).toBe('outerwear')
  expect(item.tags).toEqual(['warm'])
  expect(item.images.map((i) => i.id)).toEqual(['a', 'b'])
  expect(item.createdAt).toBe('2026-11-10T10:00:00+00:00')
})

test('rowToItem throws on a category outside the domain list', () => {
  expect(() =>
    rowToItem({
      id: 'i1', owner_id: 'u1', location_id: null, name: '', category: 'hats', subcategory: null, primary_color: null, colors: [], seasons: [], material: null, brand: null,
      availability: 'available', source: 'photo', source_snapshot_id: null, purchased_on: null, notes: null, tags: [], favorite: false, archived_at: null,
      created_at: 'x', updated_at: 'x', item_images: [],
    }),
  ).toThrow(/category/)
})

test('rowToLocation, rowToSnapshot and rowToProfile map snake_case to camelCase', () => {
  expect(rowToLocation({ id: 'l1', owner_id: 'u1', name: 'Home', kind: 'wardrobe', sort_order: 2, created_at: 'c', updated_at: 'u' })).toEqual({ id: 'l1', name: 'Home', kind: 'wardrobe', sortOrder: 2, createdAt: 'c' })
  expect(rowToSnapshot({ id: 's1', owner_id: 'u1', location_id: 'l1', storage_path: 'u1/snapshots/s1.jpg', width: null, height: null, note: 'Top shelf', created_at: 'c' })).toEqual({ id: 's1', locationId: 'l1', storagePath: 'u1/snapshots/s1.jpg', width: null, height: null, note: 'Top shelf', createdAt: 'c' })
  expect(rowToProfile({ id: 'u1', display_name: null, onboarding_completed_at: null, current_location_id: 'l1', preferences: { a: 1 }, created_at: 'c', updated_at: 'u' })).toEqual({ id: 'u1', currentLocationId: 'l1', onboardingCompletedAt: null, preferences: { a: 1 } })
})
