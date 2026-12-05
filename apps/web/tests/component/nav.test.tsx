import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Nav } from '@/components/sections/Nav'

test('mobile drawer opens, traps aria state and closes on Escape', async () => {
  const user = userEvent.setup()
  render(<Nav />)
  const burger = screen.getByRole('button', { name: /open navigation/i })
  expect(burger.getAttribute('aria-expanded')).toBe('false')
  await user.click(burger)
  expect(burger.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('dialog', { name: /navigation/i })).toBeDefined()
  expect(document.body.style.overflow).toBe('hidden')
  await user.keyboard('{Escape}')
  expect(burger.getAttribute('aria-expanded')).toBe('false')
  expect(document.body.style.overflow).toBe('')
})

test('drawer closes when a link is clicked', async () => {
  const user = userEvent.setup()
  render(<Nav />)
  await user.click(screen.getByRole('button', { name: /open navigation/i }))
  await user.click(screen.getByRole('dialog').querySelector('a[href="#archive"]')!)
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('Tab from the last drawer element wraps focus to the first one', async () => {
  const user = userEvent.setup()
  render(<Nav />)
  await user.click(screen.getByRole('button', { name: /open navigation/i }))
  const dialog = screen.getByRole('dialog')
  const items = dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
  const first = items[0]
  const last = items[items.length - 1]
  last.focus()
  await user.tab()
  expect(document.activeElement).toBe(first)
  await user.tab({ shift: true })
  expect(document.activeElement).toBe(last)
})

test('Escape returns focus to the burger', async () => {
  const user = userEvent.setup()
  render(<Nav />)
  const burger = screen.getByRole('button', { name: /open navigation/i })
  await user.click(burger)
  expect(document.activeElement).not.toBe(burger)
  await user.keyboard('{Escape}')
  expect(document.activeElement).toBe(burger)
})

test('drawer closes when the viewport crosses the md breakpoint', async () => {
  let listener: ((e: { matches: boolean }) => void) | null = null
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: false, media: q,
    addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => { listener = fn },
    removeEventListener: () => { listener = null },
  }))
  const user = userEvent.setup()
  render(<Nav />)
  await user.click(screen.getByRole('button', { name: /open navigation/i }))
  expect(listener).not.toBeNull()
  act(() => listener!({ matches: true }))
  expect(screen.queryByRole('dialog')).toBeNull()
  vi.unstubAllGlobals()
})
