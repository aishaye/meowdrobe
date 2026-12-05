import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(process.cwd(), 'public', 'brand')

describe('brand assets', () => {
  it('has logos and banners', () => {
    for (const f of ['logo-wide.png', 'logo-square.png', 'banner-hero.webp', 'banner-wide.webp']) {
      expect(existsSync(join(dir, f)), f).toBe(true)
    }
  })

  it('has 36 cat stickers and 13 icons in the manifest', () => {
    const manifest = JSON.parse(readFileSync(join(dir, 'stickers', 'manifest.json'), 'utf8')) as Record<string, { file: string; width: number; height: number }>
    const keys = Object.keys(manifest)
    expect(keys.filter((k) => k.startsWith('cat-')).length).toBe(36)
    expect(keys.filter((k) => k.startsWith('icon-')).length).toBe(13)
    for (const k of keys) {
      expect(existsSync(join(dir, 'stickers', manifest[k].file)), k).toBe(true)
      expect(Math.max(manifest[k].width, manifest[k].height)).toBeLessThanOrEqual(512)
    }
  })
})
