import { EMPTY_FILTER, countByLocation, filterItems, sortItems } from '@/lib/closet-query'
import { makeItem } from '@/test/fixtures'

const items = [
  makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', brand: 'COS', locationId: 'home', createdAt: '2026-01-03T00:00:00Z' }),
  makeItem({ id: 'tee', name: '', category: 'tops', tags: ['white', 'basic'], locationId: 'home', createdAt: '2026-01-02T00:00:00Z' }),
  makeItem({ id: 'boots', name: 'Chelsea boots', category: 'shoes', subcategory: 'boots', locationId: 'bag', createdAt: '2026-01-04T00:00:00Z' }),
  makeItem({ id: 'loose', name: 'Scarf', category: 'accessories', locationId: null, createdAt: '2026-01-01T00:00:00Z' }),
]

test('empty filter returns everything newest first', () => {
  expect(filterItems(items, EMPTY_FILTER).map((i) => i.id)).toEqual(['boots', 'coat', 'tee', 'loose'])
})

test('query matches name, brand, subcategory, tags and category label, case-insensitively, all tokens required', () => {
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'cos' }).map((i) => i.id)).toEqual(['coat'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'BOOTS' }).map((i) => i.id)).toEqual(['boots'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'white basic' }).map((i) => i.id)).toEqual(['tee'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'white blue' })).toEqual([])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'tops' }).map((i) => i.id)).toEqual(['tee'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: '   ' })).toHaveLength(4)
})

test('location and category filters combine with the query', () => {
  expect(filterItems(items, { ...EMPTY_FILTER, locationId: 'home' }).map((i) => i.id)).toEqual(['coat', 'tee'])
  expect(filterItems(items, { ...EMPTY_FILTER, locationId: 'unplaced' }).map((i) => i.id)).toEqual(['loose'])
  expect(filterItems(items, { ...EMPTY_FILTER, locationId: 'home', category: 'tops' }).map((i) => i.id)).toEqual(['tee'])
  expect(filterItems(items, { query: 'coat', locationId: 'bag', category: 'all' })).toEqual([])
})

test('sortItems is stable newest first and does not mutate', () => {
  const copy = [...items]
  const sorted = sortItems(copy)
  expect(sorted.map((i) => i.id)).toEqual(['boots', 'coat', 'tee', 'loose'])
  expect(copy.map((i) => i.id)).toEqual(['coat', 'tee', 'boots', 'loose'])
})

test('countByLocation counts total, per location and unplaced', () => {
  expect(countByLocation(items)).toEqual({ total: 4, byLocation: { home: 2, bag: 1 }, unplaced: 1 })
})

test('query matches the primary colour too: "black coat" finds a black item named "Wool coat"', () => {
  const wool = makeItem({ id: 'wool', name: 'Wool coat', category: 'outerwear', primaryColor: 'black' })
  const red = makeItem({ id: 'red', name: 'Rain coat', category: 'outerwear', primaryColor: 'red' })
  expect(filterItems([wool, red], { ...EMPTY_FILTER, query: 'black coat' }).map((i) => i.id)).toEqual(['wool'])
  expect(filterItems([wool, red], { ...EMPTY_FILTER, query: 'black outerwear' }).map((i) => i.id)).toEqual(['wool'])
})
