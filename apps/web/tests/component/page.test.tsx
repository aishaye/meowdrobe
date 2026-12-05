import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Page from '@/app/page'

vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ taken: 0, cap: 5000 }), { status: 200 })))

test('page renders all sections in order with one h1', () => {
  render(<Page />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  const ids = Array.from(document.querySelectorAll('section[id]')).map((s) => s.id)
  expect(ids).toEqual(['top', 'looklab', 'archive', 'style', 'plan', 'stylequiz'])
  expect(screen.getByRole('contentinfo')).toBeDefined()
})
