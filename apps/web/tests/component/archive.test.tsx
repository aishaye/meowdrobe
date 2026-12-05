import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Archive } from '@/components/sections/Archive'

test('filter dims cards of other categories', async () => {
  const user = userEvent.setup()
  render(<Archive />)
  const cards = screen.getAllByTestId('archive-card')
  expect(cards).toHaveLength(11)
  expect(cards.every((c) => c.getAttribute('data-dimmed') === 'false')).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Shoes' }))
  const shoes = screen.getAllByTestId('archive-card').filter((c) => c.getAttribute('data-cat') === 'shoes')
  const others = screen.getAllByTestId('archive-card').filter((c) => c.getAttribute('data-cat') !== 'shoes')
  expect(shoes).toHaveLength(2)
  expect(shoes.every((c) => c.getAttribute('data-dimmed') === 'false')).toBe(true)
  expect(others.every((c) => c.getAttribute('data-dimmed') === 'true')).toBe(true)
})
