import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Placeholder } from '@/components/ui/Placeholder'

test('renders a paper slot with the brand sticker when no image', () => {
  const { container } = render(<Placeholder visual={{ id: 't1', label: 'Top / 001', category: 'tops', sticker: 'icon.hanger' }} />)
  const slot = container.querySelector('[data-placeholder="t1"]')
  expect(slot).not.toBeNull()
  expect(slot?.classList.contains('ph')).toBe(true)
  // next/image URL-encodes the source (/_next/image?url=...); decorative sticker has alt="", so it is not exposed as role=img; query the DOM directly
  expect(container.querySelector('img')?.getAttribute('src')).toContain(encodeURIComponent('/brand/stickers/'))
})

test('renders the real image when provided', () => {
  render(<Placeholder visual={{ id: 't1', label: 'Top / 001', sticker: 'icon.hanger', image: '/photos/top-001.jpg' }} />)
  const img = screen.getByRole('img', { name: 'Top / 001' })
  expect(img.getAttribute('src')).toContain('top-001')
})
