import type { Item } from '@/data/types'
import { traitsOf } from './item-traits'

/**
 * Раскладка образа как flat-lay: основная колонка сверху вниз — головной убор, верх (или верхняя одежда),
 * низ (или платье), обувь; боковая колонка — очки, второй слой, сумка, ремень, наушники и прочее.
 * Координаты в долях холста (0..1), холст — W × W·ASPECT.
 */
export const COLLAGE_ASPECT = 1.3

export type CollageRole = 'head' | 'upper' | 'bottom' | 'dress' | 'shoes' | 'side'
export interface CollageSlot {
  itemId: string
  role: CollageRole
  x: number
  y: number
  w: number
  h: number
}

const text = (i: Item) => `${i.subcategory ?? ''} ${i.name}`.toLowerCase()
export const isHeadwear = (i: Item) => i.category === 'accessories' && /\b(cap|hat|beanie|beret|bucket)\b/.test(text(i))
export const isEyewear = (i: Item) => i.category === 'accessories' && /glasses|sunglass/.test(text(i))
export const isHeadphones = (i: Item) => /headphone|earbud|earphone/.test(text(i))

const MAIN_WEIGHT: Record<Exclude<CollageRole, 'side'>, number> = { head: 0.6, upper: 1.5, bottom: 1.6, dress: 2.9, shoes: 0.8 }

function mainWeight(role: Exclude<CollageRole, 'side'>, i: Item): number {
  // Шорты и мини короче брюк: не растягиваем их на высоту джинсов.
  if (role === 'bottom' && /short|mini/.test(text(i))) return 1.15
  return MAIN_WEIGHT[role]
}

function sideWeight(i: Item): number {
  if (isEyewear(i)) return 0.55
  if (i.category === 'bags') return 1.05
  if (/belt/.test(text(i))) return 0.4
  if (isHeadphones(i)) return 0.75
  if (i.category === 'tops' || i.category === 'outerwear') return 1.25
  return 0.65
}

function sideOrder(i: Item): number {
  if (isEyewear(i)) return 0
  if (i.category === 'tops' || i.category === 'outerwear') return 1
  if (isHeadphones(i)) return 2
  if (i.category === 'bags') return 3
  if (/belt/.test(text(i))) return 4
  return 5
}

export function assignRoles(items: Item[]): { role: CollageRole; item: Item }[] {
  const out: { role: CollageRole; item: Item }[] = []
  const left = [...items]
  const take = (pred: (i: Item) => boolean): Item | null => {
    const idx = left.findIndex(pred)
    return idx >= 0 ? left.splice(idx, 1)[0] : null
  }
  const head = take(isHeadwear)
  if (head) out.push({ role: 'head', item: head })
  const dress = take((i) => i.category === 'dresses')
  // Главный верх: верхняя одежда, если есть, иначе средний слой, иначе базовый.
  const upper = take((i) => i.category === 'outerwear') ?? take((i) => i.category === 'tops' && traitsOf(i).layer === 'mid') ?? (dress ? null : take((i) => i.category === 'tops'))
  if (upper) out.push({ role: 'upper', item: upper })
  if (dress) out.push({ role: 'dress', item: dress })
  const bottom = dress ? null : take((i) => i.category === 'bottoms')
  if (bottom) out.push({ role: 'bottom', item: bottom })
  const shoes = take((i) => i.category === 'shoes')
  if (shoes) out.push({ role: 'shoes', item: shoes })
  left.sort((a, b) => sideOrder(a) - sideOrder(b)).forEach((item) => out.push({ role: 'side', item }))
  return out
}

export function collageLayout(items: Item[]): CollageSlot[] {
  const roles = assignRoles(items)
  const main = roles.filter((r) => r.role !== 'side')
  const side = roles.filter((r) => r.role === 'side')
  const H = COLLAGE_ASPECT
  // Небольшой нахлёст: у картинок вещей есть свои поля, так образ выглядит собранным, а не разбросанным.
  const GAP = -0.02
  const PAD = 0.03
  const hasSide = side.length > 0
  const mainW = hasSide ? 0.6 : 0.72
  const mainX = hasSide ? PAD : (1 - mainW) / 2
  const slots: CollageSlot[] = []

  const stack = (list: { role: CollageRole; item: Item }[], weight: (r: { role: CollageRole; item: Item }) => number, x: number, w: number) => {
    if (!list.length) return
    const avail = H - PAD * 2 - GAP * (list.length - 1)
    const total = list.reduce((s, r) => s + weight(r), 0)
    // Если вещей мало, не растягиваем их на весь холст: ограничиваем высоту и центрируем стопку.
    const scale = Math.min(avail / total, 0.72)
    const used = total * scale + GAP * (list.length - 1)
    let y = Math.max(PAD, PAD + (H - PAD * 2 - used) / 2)
    for (const r of list) {
      const h = weight(r) * scale
      slots.push({ itemId: r.item.id, role: r.role, x, y: y / H, w, h: h / H })
      y += h + GAP
    }
  }
  stack(main, (r) => mainWeight(r.role as Exclude<CollageRole, 'side'>, r.item), mainX, mainW)
  stack(side, (r) => sideWeight(r.item), mainX + mainW + 0.02, 1 - (mainX + mainW + 0.02) - PAD)
  return slots
}
