import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Week } from '@/components/sections/Week'

test('renders seven days with temps and looks', () => {
  render(<Week />)
  const days = screen.getAllByRole('article')
  expect(days).toHaveLength(7)
  expect(days[0].textContent).toContain('MON')
  expect(days[0].textContent).toContain('27°')
  expect(days[6].textContent).toContain('Hoodie & cargos')
})

test('each day shows its outfit illustration (Asset B lives only here)', () => {
  render(<Week />)
  const imgs = screen.getAllByRole('img')
  expect(imgs).toHaveLength(7)
  expect(imgs[0].getAttribute('alt')).toMatch(/^Monday outfit/)
  for (const img of imgs) expect(img.getAttribute('src')).toMatch(/brand(%2F|\/)week(%2F|\/)outfit-0\d\.webp/)
})
