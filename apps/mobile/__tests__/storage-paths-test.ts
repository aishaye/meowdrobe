import { itemImagePath, snapshotPath } from '@/lib/storage-paths'

test('paths start with the owner folder as the migration requires', () => {
  expect(itemImagePath('u1', 'i1', 'img1')).toBe('u1/items/i1/img1.jpg')
  expect(snapshotPath('u1', 's1')).toBe('u1/snapshots/s1.jpg')
})

test('rejects ids with slashes to keep the folder layout intact', () => {
  expect(() => itemImagePath('u1', 'a/b', 'img')).toThrow(/invalid id/)
  expect(() => snapshotPath('u1/..', 's1')).toThrow(/invalid id/)
})
