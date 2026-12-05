import { render, screen, fireEvent } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Hero } from '@/components/sections/Hero'

test('hero renders headline, CTA and six draggable pieces', () => {
  render(<Hero />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('See it. Style it. Wear more of it.')
  expect(screen.getByRole('link', { name: /request access/i }).getAttribute('href')).toBe('#stylequiz')
  expect(screen.getAllByTestId('hero-piece')).toHaveLength(6)
})

test('dragging a piece moves it', () => {
  render(<Hero />)
  const piece = screen.getAllByTestId('hero-piece')[0]
  fireEvent.pointerDown(piece, { clientX: 100, clientY: 100, pointerId: 1 })
  fireEvent.pointerMove(piece, { clientX: 160, clientY: 130, pointerId: 1 })
  expect(piece.style.transform).toContain('translate(60px, 30px)')
  fireEvent.pointerUp(piece, { clientX: 160, clientY: 130, pointerId: 1 })
  expect(piece.style.transform).toContain('translate(60px, 30px)')
})

test('last grabbed piece is raised above the others', () => {
  render(<Hero />)
  const [first, second] = screen.getAllByTestId('hero-piece')
  fireEvent.pointerDown(second, { clientX: 10, clientY: 10, pointerId: 1 })
  fireEvent.pointerUp(second, { clientX: 10, clientY: 10, pointerId: 1 })
  expect(second.getAttribute('data-top')).toBe('true')
  expect(first.getAttribute('data-top')).toBe('false')
})
