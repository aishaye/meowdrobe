import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { LookLab } from '@/components/sections/LookLab'

test('clicking a mini look makes it the main look and updates labels', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  const main = screen.getByTestId('main-look')
  expect(within(main).getByText(/Look_004/)).toBeDefined()
  await user.click(screen.getByRole('button', { name: /Look_011/ }))
  expect(within(screen.getByTestId('main-look')).getByText(/Look_011/)).toBeDefined()
  expect(screen.getByTestId('look-mood').textContent).toBe('Night')
})

test('Night chip makes the Night look the main look', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  await user.click(screen.getByRole('button', { name: 'Night' }))
  expect(within(screen.getByTestId('main-look')).getByText(/Look_011/)).toBeDefined()
  expect(screen.getByRole('button', { name: 'Night' }).getAttribute('aria-pressed')).toBe('true')
})

test('mood chips pick the main look, minis stay complete, Maximal and shuffle rotate', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  expect(screen.getAllByTestId('mini-look')).toHaveLength(4)
  await user.click(screen.getByRole('button', { name: 'Soft' }))
  expect(within(screen.getByTestId('main-look')).getByText(/Look_014/)).toBeDefined()
  expect(screen.getByTestId('look-mood').textContent).toBe('Soft')
  expect(screen.getAllByTestId('mini-look')).toHaveLength(4)
  const beforeMax = screen.getByTestId('main-look').textContent
  await user.click(screen.getByRole('button', { name: 'Maximal' }))
  expect(screen.getByTestId('main-look').textContent).not.toBe(beforeMax)
  expect(screen.getAllByTestId('mini-look')).toHaveLength(4)
  const before = screen.getByTestId('main-look').textContent
  await user.click(screen.getByRole('button', { name: /shuffle/i }))
  expect(screen.getByTestId('main-look').textContent).not.toBe(before)
  expect(screen.getByRole('button', { name: /shuffle/i }).hasAttribute('aria-pressed')).toBe(false)
})

test('save look toggles its label', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  await user.click(screen.getByRole('button', { name: 'Save look' }))
  expect(screen.getByRole('button', { name: 'Saved ✓' })).toBeDefined()
})

test('swipe buttons rotate the top card', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  const top = () => screen.getAllByTestId('swipe-card').at(-1)!.textContent
  expect(top()).toContain('ITEM_001')
  await user.click(screen.getByRole('button', { name: /keep/i }))
  expect(top()).toContain('ITEM_002')
  await user.click(screen.getByRole('button', { name: /skip/i }))
  expect(top()).toContain('ITEM_003')
})
