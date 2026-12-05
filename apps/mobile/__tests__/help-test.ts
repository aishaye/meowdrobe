import { HELP_ARTICLES, searchHelp } from '@/lib/assistant/help'

test('there are at least ten articles with unique slugs and non-empty bodies', () => {
  expect(HELP_ARTICLES.length).toBeGreaterThanOrEqual(10)
  expect(new Set(HELP_ARTICLES.map((a) => a.slug)).size).toBe(HELP_ARTICLES.length)
  for (const a of HELP_ARTICLES) expect(a.body.length).toBeGreaterThan(40)
})

test('search ranks title matches first and falls back to keywords', () => {
  const r = searchHelp('delete')
  expect(r[0].slug).toBe('delete-item')
  expect(searchHelp('undo').map((a) => a.slug)).toContain('delete-item')
  expect(searchHelp('zzzz')).toEqual([])
  expect(searchHelp('').length).toBe(HELP_ARTICLES.length)
})
