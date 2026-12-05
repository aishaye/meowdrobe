import type { Category } from '@meowdrobe/db'
import type { NewItem } from '@/data/types'
import { traitTags, type Layer, type Season, type Silhouette } from '@/lib/item-traits'

/**
 * Starter Wardrobe: постоянная библиотека базовых вещей. Выбранные пользователем вещи
 * сохраняются как обычные строки items (с атрибутами в subcategory / primary_color / seasons / tags),
 * поэтому работают везде, где работают свои вещи: шкаф, генератор, неделя, чемодан, аутфиты.
 * Картинки — изолированные вещи на прозрачном фоне (assets/starter/*.webp), сгенерированы для Meowdrobe.
 */
export interface StarterItem {
  id: string
  name: string
  image: number
  category: Category
  subcategory: string
  color: string
  seasons: Season[]
  tempMin: number
  tempMax: number
  layer: Layer
  silhouette: Silhouette
  styles: string[]
}

const ALL: Season[] = ['spring', 'summer', 'autumn', 'winter']
const WARM: Season[] = ['spring', 'summer']
const COOL: Season[] = ['spring', 'autumn', 'winter']
const COLD: Season[] = ['autumn', 'winter']

export const STARTER_ITEMS: StarterItem[] = [
  // Tops
  { id: 'white-tee', name: 'White basic T-shirt', image: require('../../../assets/starter/white-tee.webp'), category: 'tops', subcategory: 't-shirt', color: 'white', seasons: ALL, tempMin: 12, tempMax: 40, layer: 'base', silhouette: 'regular', styles: ['casual', 'minimal'] },
  { id: 'black-tee', name: 'Black basic T-shirt', image: require('../../../assets/starter/black-tee.webp'), category: 'tops', subcategory: 't-shirt', color: 'black', seasons: ALL, tempMin: 12, tempMax: 40, layer: 'base', silhouette: 'regular', styles: ['casual', 'minimal'] },
  { id: 'gray-tee', name: 'Gray basic T-shirt', image: require('../../../assets/starter/gray-tee.webp'), category: 'tops', subcategory: 't-shirt', color: 'grey', seasons: ALL, tempMin: 12, tempMax: 40, layer: 'base', silhouette: 'regular', styles: ['casual', 'minimal'] },
  { id: 'white-tank', name: 'White tank top', image: require('../../../assets/starter/white-tank.webp'), category: 'tops', subcategory: 'tank top', color: 'white', seasons: WARM, tempMin: 20, tempMax: 40, layer: 'base', silhouette: 'fitted', styles: ['casual', 'minimal'] },
  { id: 'black-tank', name: 'Black tank top', image: require('../../../assets/starter/black-tank.webp'), category: 'tops', subcategory: 'tank top', color: 'black', seasons: WARM, tempMin: 20, tempMax: 40, layer: 'base', silhouette: 'fitted', styles: ['casual', 'minimal', 'edgy'] },
  { id: 'gray-tank', name: 'Gray tank top', image: require('../../../assets/starter/gray-tank.webp'), category: 'tops', subcategory: 'tank top', color: 'grey', seasons: WARM, tempMin: 20, tempMax: 40, layer: 'base', silhouette: 'fitted', styles: ['casual', 'sporty'] },
  { id: 'white-fitted-top', name: 'White fitted top', image: require('../../../assets/starter/white-fitted-top.webp'), category: 'tops', subcategory: 'fitted top', color: 'white', seasons: ALL, tempMin: 15, tempMax: 35, layer: 'base', silhouette: 'fitted', styles: ['casual', 'going-out'] },
  { id: 'black-fitted-top', name: 'Black fitted top', image: require('../../../assets/starter/black-fitted-top.webp'), category: 'tops', subcategory: 'fitted top', color: 'black', seasons: ALL, tempMin: 15, tempMax: 35, layer: 'base', silhouette: 'fitted', styles: ['going-out', 'edgy'] },
  { id: 'white-longsleeve', name: 'White long-sleeve top', image: require('../../../assets/starter/white-longsleeve.webp'), category: 'tops', subcategory: 'long-sleeve top', color: 'white', seasons: COOL, tempMin: -10, tempMax: 20, layer: 'base', silhouette: 'fitted', styles: ['casual', 'minimal'] },
  { id: 'black-longsleeve', name: 'Black long-sleeve top', image: require('../../../assets/starter/black-longsleeve.webp'), category: 'tops', subcategory: 'long-sleeve top', color: 'black', seasons: COOL, tempMin: -10, tempMax: 20, layer: 'base', silhouette: 'fitted', styles: ['minimal', 'edgy'] },
  { id: 'white-button-up', name: 'White button-up shirt', image: require('../../../assets/starter/white-button-up.webp'), category: 'tops', subcategory: 'shirt', color: 'white', seasons: ALL, tempMin: 10, tempMax: 30, layer: 'base', silhouette: 'regular', styles: ['smart', 'minimal'] },
  // Bottoms
  { id: 'blue-jeans', name: 'Classic blue jeans', image: require('../../../assets/starter/blue-jeans.webp'), category: 'bottoms', subcategory: 'jeans', color: 'blue', seasons: ALL, tempMin: -10, tempMax: 26, layer: 'none', silhouette: 'straight', styles: ['casual'] },
  { id: 'light-blue-jeans', name: 'Light blue jeans', image: require('../../../assets/starter/light-blue-jeans.webp'), category: 'bottoms', subcategory: 'jeans', color: 'blue', seasons: ['spring', 'summer', 'autumn'], tempMin: 5, tempMax: 28, layer: 'none', silhouette: 'straight', styles: ['casual'] },
  { id: 'black-jeans', name: 'Black jeans', image: require('../../../assets/starter/black-jeans.webp'), category: 'bottoms', subcategory: 'jeans', color: 'black', seasons: ALL, tempMin: -10, tempMax: 26, layer: 'none', silhouette: 'straight', styles: ['casual', 'edgy'] },
  { id: 'black-trousers', name: 'Black trousers', image: require('../../../assets/starter/black-trousers.webp'), category: 'bottoms', subcategory: 'trousers', color: 'black', seasons: ALL, tempMin: -5, tempMax: 28, layer: 'none', silhouette: 'straight', styles: ['smart', 'minimal'] },
  { id: 'gray-trousers', name: 'Gray trousers', image: require('../../../assets/starter/gray-trousers.webp'), category: 'bottoms', subcategory: 'trousers', color: 'grey', seasons: ALL, tempMin: -5, tempMax: 28, layer: 'none', silhouette: 'straight', styles: ['smart', 'minimal'] },
  { id: 'black-shorts', name: 'Black shorts', image: require('../../../assets/starter/black-shorts.webp'), category: 'bottoms', subcategory: 'shorts', color: 'black', seasons: WARM, tempMin: 22, tempMax: 40, layer: 'none', silhouette: 'relaxed', styles: ['casual', 'sporty'] },
  { id: 'denim-shorts', name: 'Denim shorts', image: require('../../../assets/starter/denim-shorts.webp'), category: 'bottoms', subcategory: 'shorts', color: 'blue', seasons: WARM, tempMin: 22, tempMax: 40, layer: 'none', silhouette: 'regular', styles: ['casual'] },
  { id: 'black-mini-skirt', name: 'Black mini skirt', image: require('../../../assets/starter/black-mini-skirt.webp'), category: 'bottoms', subcategory: 'mini skirt', color: 'black', seasons: ['spring', 'summer', 'autumn'], tempMin: 14, tempMax: 35, layer: 'none', silhouette: 'a-line', styles: ['going-out', 'edgy'] },
  { id: 'gray-mini-skirt', name: 'Gray mini skirt', image: require('../../../assets/starter/gray-mini-skirt.webp'), category: 'bottoms', subcategory: 'mini skirt', color: 'grey', seasons: ['spring', 'summer', 'autumn'], tempMin: 14, tempMax: 35, layer: 'none', silhouette: 'a-line', styles: ['casual', 'preppy'] },
  // Outerwear & knitwear
  { id: 'black-leather-jacket', name: 'Black leather jacket', image: require('../../../assets/starter/black-leather-jacket.webp'), category: 'outerwear', subcategory: 'leather jacket', color: 'black', seasons: ['spring', 'autumn'], tempMin: 6, tempMax: 18, layer: 'outer', silhouette: 'fitted', styles: ['edgy', 'going-out'] },
  { id: 'black-blazer', name: 'Black blazer', image: require('../../../assets/starter/black-blazer.webp'), category: 'outerwear', subcategory: 'blazer', color: 'black', seasons: ['spring', 'autumn'], tempMin: 10, tempMax: 22, layer: 'outer', silhouette: 'regular', styles: ['smart', 'minimal'] },
  { id: 'gray-hoodie', name: 'Gray hoodie', image: require('../../../assets/starter/gray-hoodie.webp'), category: 'tops', subcategory: 'hoodie', color: 'grey', seasons: COOL, tempMin: 0, tempMax: 18, layer: 'mid', silhouette: 'relaxed', styles: ['casual', 'sporty'] },
  { id: 'black-hoodie', name: 'Black hoodie', image: require('../../../assets/starter/black-hoodie.webp'), category: 'tops', subcategory: 'hoodie', color: 'black', seasons: COOL, tempMin: 0, tempMax: 18, layer: 'mid', silhouette: 'relaxed', styles: ['casual', 'sporty', 'edgy'] },
  { id: 'gray-sweater', name: 'Gray sweater', image: require('../../../assets/starter/gray-sweater.webp'), category: 'tops', subcategory: 'sweater', color: 'grey', seasons: COLD, tempMin: -15, tempMax: 14, layer: 'mid', silhouette: 'relaxed', styles: ['casual', 'minimal'] },
  { id: 'white-sweater', name: 'White sweater', image: require('../../../assets/starter/white-sweater.webp'), category: 'tops', subcategory: 'sweater', color: 'white', seasons: COLD, tempMin: -15, tempMax: 14, layer: 'mid', silhouette: 'oversized', styles: ['casual', 'preppy'] },
  { id: 'denim-jacket', name: 'Denim jacket', image: require('../../../assets/starter/denim-jacket.webp'), category: 'outerwear', subcategory: 'denim jacket', color: 'blue', seasons: ['spring', 'autumn'], tempMin: 10, tempMax: 21, layer: 'outer', silhouette: 'regular', styles: ['casual'] },
  { id: 'black-coat', name: 'Black coat', image: require('../../../assets/starter/black-coat.webp'), category: 'outerwear', subcategory: 'coat', color: 'black', seasons: COLD, tempMin: -15, tempMax: 10, layer: 'outer', silhouette: 'straight', styles: ['smart', 'minimal'] },
  // Footwear
  { id: 'white-sneakers', name: 'White sneakers', image: require('../../../assets/starter/white-sneakers.webp'), category: 'shoes', subcategory: 'sneakers', color: 'white', seasons: ['spring', 'summer', 'autumn'], tempMin: 5, tempMax: 40, layer: 'none', silhouette: 'none', styles: ['casual', 'minimal', 'sporty'] },
  { id: 'black-sneakers', name: 'Black sneakers', image: require('../../../assets/starter/black-sneakers.webp'), category: 'shoes', subcategory: 'sneakers', color: 'black', seasons: ALL, tempMin: 0, tempMax: 40, layer: 'none', silhouette: 'none', styles: ['casual', 'sporty'] },
  { id: 'black-boots', name: 'Black boots', image: require('../../../assets/starter/black-boots.webp'), category: 'shoes', subcategory: 'boots', color: 'black', seasons: COLD, tempMin: -20, tempMax: 16, layer: 'none', silhouette: 'none', styles: ['edgy', 'smart'] },
  { id: 'black-ballet-flats', name: 'Black ballet flats', image: require('../../../assets/starter/black-ballet-flats.webp'), category: 'shoes', subcategory: 'ballet flats', color: 'black', seasons: WARM, tempMin: 14, tempMax: 35, layer: 'none', silhouette: 'none', styles: ['smart', 'preppy'] },
  // Accessories
  { id: 'black-handbag', name: 'Black everyday handbag', image: require('../../../assets/starter/black-handbag.webp'), category: 'bags', subcategory: 'handbag', color: 'black', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['minimal', 'smart'] },
  { id: 'black-belt', name: 'Black belt', image: require('../../../assets/starter/black-belt.webp'), category: 'accessories', subcategory: 'belt', color: 'black', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['minimal'] },
  { id: 'sunglasses', name: 'Black sunglasses', image: require('../../../assets/starter/sunglasses.webp'), category: 'accessories', subcategory: 'sunglasses', color: 'black', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['minimal'] },
  // Caps, bags, winter coats, tech, eyewear
  { id: 'black-cap', name: 'Black cap', image: require('../../../assets/starter/black-cap.webp'), category: 'accessories', subcategory: 'cap', color: 'black', seasons: ALL, tempMin: -5, tempMax: 40, layer: 'none', silhouette: 'none', styles: ['casual', 'sporty'] },
  { id: 'white-cap', name: 'White cap', image: require('../../../assets/starter/white-cap.webp'), category: 'accessories', subcategory: 'cap', color: 'white', seasons: WARM, tempMin: 8, tempMax: 40, layer: 'none', silhouette: 'none', styles: ['casual', 'sporty'] },
  { id: 'beige-cap', name: 'Beige cap', image: require('../../../assets/starter/beige-cap.webp'), category: 'accessories', subcategory: 'cap', color: 'beige', seasons: ALL, tempMin: 0, tempMax: 40, layer: 'none', silhouette: 'none', styles: ['casual', 'minimal'] },
  { id: 'gray-cap', name: 'Grey cap', image: require('../../../assets/starter/gray-cap.webp'), category: 'accessories', subcategory: 'cap', color: 'grey', seasons: ALL, tempMin: -5, tempMax: 40, layer: 'none', silhouette: 'none', styles: ['casual', 'sporty'] },
  { id: 'canvas-tote', name: 'Canvas tote bag', image: require('../../../assets/starter/canvas-tote.webp'), category: 'bags', subcategory: 'tote bag', color: 'beige', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['casual', 'minimal'] },
  { id: 'black-tote', name: 'Black tote bag', image: require('../../../assets/starter/black-tote.webp'), category: 'bags', subcategory: 'tote bag', color: 'black', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['casual', 'minimal'] },
  { id: 'black-puffer', name: 'Black puffer jacket', image: require('../../../assets/starter/black-puffer.webp'), category: 'outerwear', subcategory: 'puffer jacket', color: 'black', seasons: COLD, tempMin: -25, tempMax: 6, layer: 'outer', silhouette: 'oversized', styles: ['casual', 'sporty'] },
  { id: 'camel-coat', name: 'Camel wool coat', image: require('../../../assets/starter/camel-coat.webp'), category: 'outerwear', subcategory: 'coat', color: 'beige', seasons: COLD, tempMin: -10, tempMax: 10, layer: 'outer', silhouette: 'straight', styles: ['smart', 'minimal'] },
  { id: 'gray-wool-coat', name: 'Grey wool coat', image: require('../../../assets/starter/gray-wool-coat.webp'), category: 'outerwear', subcategory: 'coat', color: 'grey', seasons: COLD, tempMin: -10, tempMax: 10, layer: 'outer', silhouette: 'straight', styles: ['smart', 'minimal'] },
  { id: 'wired-earbuds', name: 'Wired earbuds', image: require('../../../assets/starter/wired-earbuds.webp'), category: 'accessories', subcategory: 'headphones', color: 'white', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['casual', 'minimal'] },
  { id: 'wired-headphones', name: 'Wired headphones', image: require('../../../assets/starter/wired-headphones.webp'), category: 'accessories', subcategory: 'headphones', color: 'black', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['casual', 'edgy'] },
  { id: 'black-glasses', name: 'Black clear-lens glasses', image: require('../../../assets/starter/black-glasses.webp'), category: 'accessories', subcategory: 'glasses', color: 'black', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['smart', 'minimal'] },
  { id: 'silver-glasses', name: 'Silver round glasses', image: require('../../../assets/starter/silver-glasses.webp'), category: 'accessories', subcategory: 'glasses', color: 'grey', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['minimal', 'preppy'] },
  { id: 'tortoise-sunglasses', name: 'Tortoise sunglasses', image: require('../../../assets/starter/tortoise-sunglasses.webp'), category: 'accessories', subcategory: 'sunglasses', color: 'brown', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['casual', 'preppy'] },
  { id: 'brown-sunglasses', name: 'Brown oval sunglasses', image: require('../../../assets/starter/brown-sunglasses.webp'), category: 'accessories', subcategory: 'sunglasses', color: 'brown', seasons: ALL, tempMin: -30, tempMax: 45, layer: 'none', silhouette: 'none', styles: ['going-out', 'casual'] },
]

export const STARTER_GROUPS: { key: string; label: string; match: (s: StarterItem) => boolean }[] = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'tops', label: 'Tops', match: (s) => s.category === 'tops' && s.layer === 'base' },
  { key: 'bottoms', label: 'Bottoms', match: (s) => s.category === 'bottoms' },
  { key: 'layers', label: 'Outerwear & knits', match: (s) => s.category === 'outerwear' || s.layer === 'mid' },
  { key: 'shoes', label: 'Shoes', match: (s) => s.category === 'shoes' },
  { key: 'bags', label: 'Bags', match: (s) => s.category === 'bags' },
  { key: 'accessories', label: 'Caps, glasses & more', match: (s) => s.category === 'accessories' },
]

const BY_ID = new Map(STARTER_ITEMS.map((s) => [s.id, s]))

export function starterById(id: string | null | undefined): StarterItem | null {
  return id ? BY_ID.get(id) ?? null : null
}

/** Строка для items: Starter-вещь ведёт себя как своя, без фото в Storage (картинка из бандла). */
export function starterToNewItem(s: StarterItem, locationId: string | null): NewItem {
  return {
    name: s.name,
    category: s.category,
    primaryColor: s.color,
    locationId,
    brand: null,
    notes: null,
    source: 'manual',
    sourceSnapshotId: null,
    subcategory: s.subcategory,
    seasons: s.seasons,
    tags: traitTags({ layer: s.layer, silhouette: s.silhouette, tempMin: s.tempMin, tempMax: s.tempMax, styles: s.styles, starterId: s.id }),
  }
}
