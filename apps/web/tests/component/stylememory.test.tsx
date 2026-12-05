import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { StyleMemory } from '@/components/sections/StyleMemory'

test('randomize advances to the next outfit set', async () => {
  const user = userEvent.setup()
  render(<StyleMemory />)
  expect(screen.getByTestId('outfit-name').textContent).toBe('Rain / Class')
  await user.click(screen.getByRole('button', { name: /randomize look/i }))
  await act(async () => { await new Promise((r) => setTimeout(r, 200)) })
  expect(screen.getByTestId('outfit-name').textContent).toBe('Clear / Studio')
})

test('two rapid randomize clicks advance by exactly one outfit', async () => {
  const user = userEvent.setup()
  render(<StyleMemory />)
  const btn = screen.getByRole('button', { name: /randomize look/i })
  await user.click(btn)
  await user.click(btn)
  await act(async () => { await new Promise((r) => setTimeout(r, 400)) })
  expect(screen.getByTestId('outfit-name').textContent).toBe('Clear / Studio')
})

test('auto-advance is disabled under reduced motion', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }))
  vi.useFakeTimers()
  render(<StyleMemory />)
  vi.advanceTimersByTime(6000)
  expect(screen.getByTestId('outfit-name').textContent).toBe('Rain / Class')
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
