import { PERSIST_MAX_AGE_MS, shouldPersistQuery } from '@/data/persist'

test('persists wardrobe reads but never signed urls or help search', () => {
  expect(shouldPersistQuery(['items'])).toBe(true)
  expect(shouldPersistQuery(['items', 'abc'])).toBe(true)
  expect(shouldPersistQuery(['locations'])).toBe(true)
  expect(shouldPersistQuery(['snapshots'])).toBe(true)
  expect(shouldPersistQuery(['outfits'])).toBe(true)
  expect(shouldPersistQuery(['profile'])).toBe(true)
  expect(shouldPersistQuery(['signed-url', 'me/items/a/1.jpg'])).toBe(false)
  expect(shouldPersistQuery(['anything-else'])).toBe(false)
})

test('cache lives a day', () => {
  expect(PERSIST_MAX_AGE_MS).toBe(24 * 60 * 60 * 1000)
})
