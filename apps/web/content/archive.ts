import type { Category, Visual } from './types'

/** Карточки архива: позиция и поворот заданы классами прототипа V15 (.scatter-card.s1 … .s11). */
type Item = Visual & { category: Category; slot: string }
const mk = (id: string, label: string, category: Category, sticker: Visual['sticker'], slot: string): Item => ({ id, label, category, sticker, slot })

export const ARCHIVE_FILTERS = ['all', 'tops', 'layers', 'bottoms', 'shoes', 'bags'] as const
export const ARCHIVE_LABELS: Record<(typeof ARCHIVE_FILTERS)[number], string> = { all: 'All', tops: 'Tops', layers: 'Layers', bottoms: 'Bottoms', shoes: 'Shoes', bags: 'Bags' }

export const ARCHIVE_ITEMS: Item[] = [
  mk('a1', 'Top / 001', 'tops', 'icon.hanger', 's1'),
  mk('a2', 'Layer / 006', 'layers', 'cat.back-coat', 's2'),
  mk('a3', 'Bottom / 011', 'bottoms', 'icon.clothes', 's3'),
  mk('a4', 'Bag / 015', 'bags', 'icon.bag', 's4'),
  mk('a5', 'Top / 018', 'tops', 'cat.hands-hips', 's5'),
  mk('a6', 'Layer / 022', 'layers', 'cat.cap-blanket', 's6'),
  mk('a7', 'Shoes / 029', 'shoes', 'icon.star', 's7'),
  mk('a8', 'Bag / 033', 'bags', 'cat.shopping-bag', 's8'),
  mk('a9', 'Bottom / 041', 'bottoms', 'icon.hanger', 's9'),
  mk('a10', 'Top / 047', 'tops', 'cat.sparkle-arms', 's10'),
  mk('a11', 'Shoes / 055', 'shoes', 'cat.run-bag', 's11'),
]
