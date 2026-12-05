import type { Category } from '@meowdrobe/db'
import type { Item } from '@/data/types'

/**
 * Атрибуты вещи, которые нужны генератору образов, погоде, фильтру силуэта и чемодану.
 * Хранятся в существующих колонках items: subcategory, primary_color, seasons и tags
 * (`layer:*`, `silhouette:*`, `temp:min..max`, `style:*`, `starter:*`), поэтому новая миграция не нужна.
 */
export type Layer = 'base' | 'mid' | 'outer' | 'none'
export type Silhouette = 'fitted' | 'regular' | 'relaxed' | 'oversized' | 'straight' | 'a-line' | 'none'
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

export const SILHOUETTES: { value: Exclude<Silhouette, 'none'>; label: string }[] = [
  { value: 'fitted', label: 'Fitted' },
  { value: 'regular', label: 'Regular' },
  { value: 'relaxed', label: 'Relaxed' },
  { value: 'oversized', label: 'Oversized' },
  { value: 'straight', label: 'Straight' },
  { value: 'a-line', label: 'A-line' },
]

export interface ItemTraits {
  layer: Layer
  silhouette: Silhouette
  /** Диапазон комфортной температуры, °C. */
  tempMin: number
  tempMax: number
  seasons: Season[]
  styles: string[]
  /** id из Starter Wardrobe или null для своей вещи. */
  starterId: string | null
}

const ALL_SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']

export function traitTags(t: { layer: Layer; silhouette: Silhouette; tempMin: number; tempMax: number; styles: string[]; starterId?: string | null }): string[] {
  return [
    ...(t.starterId ? [`starter:${t.starterId}`] : []),
    `layer:${t.layer}`,
    `silhouette:${t.silhouette}`,
    `temp:${t.tempMin}..${t.tempMax}`,
    ...t.styles.map((s) => `style:${s}`),
  ]
}

function tagValue(tags: string[], key: string): string | null {
  const hit = tags.find((t) => t.startsWith(`${key}:`))
  return hit ? hit.slice(key.length + 1) : null
}

export function starterIdOf(item: Pick<Item, 'tags'>): string | null {
  return tagValue(item.tags, 'starter')
}

/** Значения по умолчанию для своих вещей без тегов: по категории и словам в названии. */
function defaults(category: Category, text: string): Omit<ItemTraits, 'seasons' | 'styles' | 'starterId'> {
  const has = (re: RegExp) => re.test(text)
  switch (category) {
    case 'outerwear':
      if (has(/coat|parka|puffer|down/)) return { layer: 'outer', silhouette: 'regular', tempMin: -15, tempMax: 10 }
      if (has(/blazer/)) return { layer: 'outer', silhouette: 'regular', tempMin: 10, tempMax: 22 }
      return { layer: 'outer', silhouette: 'regular', tempMin: 5, tempMax: 18 }
    case 'tops':
      if (has(/sweater|jumper|knit|hoodie|cardigan|sweatshirt|fleece/)) return { layer: 'mid', silhouette: 'relaxed', tempMin: -10, tempMax: 16 }
      if (has(/tank|cami/)) return { layer: 'base', silhouette: 'fitted', tempMin: 20, tempMax: 40 }
      if (has(/long.?sleeve|turtleneck/)) return { layer: 'base', silhouette: 'fitted', tempMin: -10, tempMax: 20 }
      return { layer: 'base', silhouette: 'regular', tempMin: 5, tempMax: 40 }
    case 'bottoms':
      if (has(/short/)) return { layer: 'none', silhouette: 'regular', tempMin: 20, tempMax: 40 }
      if (has(/skirt/)) return { layer: 'none', silhouette: 'a-line', tempMin: 12, tempMax: 35 }
      return { layer: 'none', silhouette: 'straight', tempMin: -15, tempMax: 28 }
    case 'dresses':
      return { layer: 'none', silhouette: 'regular', tempMin: 15, tempMax: 35 }
    case 'shoes':
      if (has(/boot/)) return { layer: 'none', silhouette: 'none', tempMin: -20, tempMax: 18 }
      if (has(/sandal|flip/)) return { layer: 'none', silhouette: 'none', tempMin: 20, tempMax: 40 }
      return { layer: 'none', silhouette: 'none', tempMin: -5, tempMax: 35 }
    default:
      return { layer: 'none', silhouette: 'none', tempMin: -30, tempMax: 45 }
  }
}

export function traitsOf(item: Pick<Item, 'tags' | 'seasons' | 'category' | 'subcategory' | 'name'>): ItemTraits {
  const text = `${item.subcategory ?? ''} ${item.name}`.toLowerCase()
  const base = defaults(item.category, text)
  const layer = (tagValue(item.tags, 'layer') as Layer | null) ?? base.layer
  const silhouette = (tagValue(item.tags, 'silhouette') as Silhouette | null) ?? base.silhouette
  const temp = tagValue(item.tags, 'temp')
  let tempMin = base.tempMin
  let tempMax = base.tempMax
  if (temp) {
    const m = /^(-?\d+)\.\.(-?\d+)$/.exec(temp)
    if (m) {
      tempMin = Number(m[1])
      tempMax = Number(m[2])
    }
  }
  const seasons = (item.seasons ?? []).filter((s): s is Season => (ALL_SEASONS as string[]).includes(s))
  return {
    layer,
    silhouette,
    tempMin,
    tempMax,
    seasons: seasons.length ? seasons : ALL_SEASONS,
    styles: item.tags.filter((t) => t.startsWith('style:')).map((t) => t.slice(6)),
    starterId: starterIdOf(item),
  }
}
