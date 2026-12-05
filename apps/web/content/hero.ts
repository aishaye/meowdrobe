import type { Visual } from './types'

/** Шесть карточек коллажа hero: размер и слот повторяют классы прототипа V15 (.piece.tall.one и т. д.). */
export const HERO_PIECES: (Visual & { size: 'tall' | 'small' | 'large'; slot: 'one' | 'two' | 'three' | 'four' | 'five' | 'six'; rot: number })[] = [
  { id: 'h1', label: 'Layer / 006', category: 'layers', sticker: 'cat.back-coat', size: 'tall', slot: 'one', rot: -7 },
  { id: 'h2', label: 'Top / 001', category: 'tops', sticker: 'icon.hanger', size: 'small', slot: 'two', rot: 4 },
  { id: 'h3', label: 'Bag / 015', category: 'bags', sticker: 'cat.shopping-bag', size: 'tall', slot: 'three', rot: 8 },
  { id: 'h4', label: 'Shoes / 029', category: 'shoes', sticker: 'icon.star', size: 'small', slot: 'four', rot: 6 },
  { id: 'h5', label: 'Bottom / 011', category: 'bottoms', sticker: 'icon.clothes', size: 'small', slot: 'five', rot: -5 },
  { id: 'h6', label: 'Look / 004', sticker: 'cat.shades-bag', size: 'large', slot: 'six', rot: -3 },
]

export const HERO_CENTER: Visual = { id: 'h-center', label: 'Wear this.', sticker: 'cat.heart-hug' }

export const HERO_TAPES = [
  { text: 'Today / 12°C / rain', cls: 't1' },
  { text: 'Move the wardrobe', cls: 't2' },
  { text: 'From what you own', cls: 't3' },
  { text: 'Today / already decided', cls: 't4' },
]
