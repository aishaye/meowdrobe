import manifest from '@/public/brand/stickers/manifest.json'

const FILES = manifest as Record<string, { file: string; width: number; height: number }>

export const STICKER_KEYS = {
  'cat.headphones-stand': 'cat-r1c1',
  'cat.hands-hips': 'cat-r1c2',
  'cat.wave-heart': 'cat-r1c3',
  'cat.laptop-headphones': 'cat-r1c4',
  'cat.sparkle-stand': 'cat-r1c5',
  'cat.sleeping': 'cat-r1c6',
  'cat.question': 'cat-r1c7',
  'cat.exclaim': 'cat-r1c8',
  'cat.glance': 'cat-r1c9',
  'cat.music': 'cat-r2c1',
  'cat.phone-heart': 'cat-r2c2',
  'cat.shades-bag': 'cat-r2c3',
  'cat.boxes': 'cat-r2c4',
  'cat.coffee-walk': 'cat-r2c5',
  'cat.camera-sit': 'cat-r2c6',
  'cat.books': 'cat-r2c7',
  'cat.heart-hug': 'cat-r2c8',
  'cat.laptop-open': 'cat-r2c9',
  'cat.phone-lying': 'cat-r3c1',
  'cat.sit-side': 'cat-r3c2',
  'cat.fists': 'cat-r3c3',
  'cat.hanger': 'cat-r3c4',
  'cat.cap-blanket': 'cat-r3c5',
  'cat.shopping-bag': 'cat-r3c6',
  'cat.sparkle-arms': 'cat-r3c7',
  'cat.back-coat': 'cat-r3c8',
  'cat.idea': 'cat-r4c1',
  'cat.phone-stand': 'cat-r4c2',
  'cat.run-bag': 'cat-r4c3',
  'cat.crouch': 'cat-r4c4',
  'cat.laptop-headphones-2': 'cat-r4c5',
  'cat.shh': 'cat-r4c6',
  'cat.crying': 'cat-r4c7',
  'cat.star-eyes': 'cat-r4c8',
  'cat.camera-shoot': 'cat-r4c9',
  'cat.beanie': 'cat-r4c10',
  'icon.heart-bubble': 'icon-01',
  'icon.exclaim': 'icon-02',
  'icon.question': 'icon-03',
  'icon.sparkle': 'icon-04',
  'icon.star': 'icon-05',
  'icon.bag': 'icon-06',
  'icon.hanger': 'icon-07',
  'icon.coffee': 'icon-08',
  'icon.laptop': 'icon-09',
  'icon.phone': 'icon-10',
  'icon.clothes': 'icon-11',
  'icon.camera': 'icon-12',
  'icon.plane': 'icon-13',
} as const

export type StickerAlias = keyof typeof STICKER_KEYS

export function stickerSrc(alias: StickerAlias): { src: string; width: number; height: number } {
  const key = STICKER_KEYS[alias]
  const m = FILES[key]
  if (!m) throw new Error(`Sticker ${alias} → ${key} missing from manifest. Run: npm run brand`)
  return { src: `/brand/stickers/${m.file}`, width: m.width, height: m.height }
}
