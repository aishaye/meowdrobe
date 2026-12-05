import type { Look, Visual } from './types'

export const MOODS = ['Clean', 'Y2K', 'Night', 'Soft', 'Maximal'] as const

export const LOOKS: Look[] = [
  { id: 'Look_004', title: 'Wear this.', weather: '12°C / Rain', occasion: 'Class + Dinner', mood: 'Clean', visual: { id: 'l4', label: 'Look_004', sticker: 'cat.headphones-stand', tint: 'chrome' } },
  { id: 'Look_007', title: 'Try this.', weather: '15°C / Clear', occasion: 'Studio', mood: 'Y2K', visual: { id: 'l7', label: 'Look_007', sticker: 'cat.shades-bag', tint: 'orchid' } },
  { id: 'Look_011', title: 'Tonight.', weather: '10°C / Night', occasion: 'Dinner', mood: 'Night', visual: { id: 'l11', label: 'Look_011', sticker: 'cat.back-coat', tint: 'lilac' } },
  { id: 'Look_014', title: 'Maybe this.', weather: '14°C / Wind', occasion: 'Lunch', mood: 'Soft', visual: { id: 'l14', label: 'Look_014', sticker: 'cat.cap-blanket', tint: 'pink' } },
]

export const SWIPE_ITEMS: Visual[] = [
  'cat.hanger', 'icon.bag', 'cat.boxes', 'icon.clothes', 'cat.beanie', 'icon.hanger', 'cat.run-bag', 'icon.star',
].map((sticker, i) => ({ id: `item-${i + 1}`, label: `ITEM_${String(i + 1).padStart(3, '0')}`, sticker: sticker as Visual['sticker'], tint: (['lilac', 'orchid', 'pink', 'chrome'] as const)[i % 4] }))
