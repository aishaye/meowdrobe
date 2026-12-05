import { validateOutfit } from '@/lib/outfit-validation'

test('requires at least one item that still exists and trims the name', () => {
  expect(validateOutfit({ name: '  Monday ', notes: '', itemIds: ['a'] }, ['a', 'b'])).toEqual({ ok: true, data: { name: 'Monday', notes: null, itemIds: ['a'] } })
  expect(validateOutfit({ name: '', notes: '', itemIds: [] }, ['a'])).toEqual({ ok: false, error: 'Pick at least one item' })
  expect(validateOutfit({ name: '', notes: '', itemIds: ['zzz'] }, ['a'])).toEqual({ ok: false, error: "Some items are no longer in your wardrobe. Pick them again" })
})

test('dedupes items, bounds the name and keeps notes', () => {
  const r = validateOutfit({ name: 'x'.repeat(61), notes: ' warm ', itemIds: ['a', 'a'] }, ['a'])
  expect(r).toEqual({ ok: false, error: 'Keep the name under 60 characters' })
  expect(validateOutfit({ name: '', notes: ' warm ', itemIds: ['a', 'a'] }, ['a'])).toEqual({ ok: true, data: { name: '', notes: 'warm', itemIds: ['a'] } })
})
