import { describe, it, expect } from 'vitest'
import { STICKER_KEYS, stickerSrc } from '@/content/stickers'

describe('stickers', () => {
  it('every alias resolves to an existing manifest entry', () => {
    for (const alias of Object.keys(STICKER_KEYS) as (keyof typeof STICKER_KEYS)[]) {
      const s = stickerSrc(alias)
      expect(s.src).toMatch(/^\/brand\/stickers\/(cat|icon)-/)
      expect(s.width).toBeGreaterThan(0)
    }
  })
  it('aliases map to unique files', () => {
    const vals = Object.values(STICKER_KEYS)
    expect(new Set(vals).size).toBe(vals.length)
  })
})
