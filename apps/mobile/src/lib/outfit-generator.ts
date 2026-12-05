import type { Item } from '@/data/types'
import { traitsOf, type ItemTraits, type Silhouette } from './item-traits'
import type { WeatherKind } from './weather'
import { isEyewear, isHeadphones, isHeadwear } from './outfit-layout'

/**
 * Генератор образов из вещей пользователя (свои и Starter Wardrobe — одинаково).
 * mode 'weather' учитывает температуру и погоду, 'random' (Randomizer) — только сочетаемость.
 */
export interface GenerateInput {
  items: Item[]
  mode: 'weather' | 'random'
  /** Дневная температура из прогноза; null — прогноза нет. */
  tempC: number | null
  weather: WeatherKind | null
  silhouette: Exclude<Silhouette, 'none'> | 'any'
  /** Ключи образов, которые не повторять (отклонённые). */
  avoid?: string[]
  rng?: () => number
}

export type GenerateResult =
  | { ok: true; itemIds: string[]; key: string; notes: string[] }
  | { ok: false; reason: string }

type Entry = { item: Item; tr: ItemTraits }

const NEUTRALS = new Set(['black', 'white', 'grey', 'beige', 'blue', 'brown'])
const TEMP_SLACK = 3

export function outfitKey(ids: string[]): string {
  return [...ids].sort().join('+')
}

function pick<T>(list: T[], rng: () => number): T | null {
  if (!list.length) return null
  return list[Math.floor(rng() * list.length)] ?? list[0]
}

export function generateOutfit(input: GenerateInput): GenerateResult {
  const rng = input.rng ?? Math.random
  const pool: Entry[] = input.items.filter((i) => i.availability === 'available' && !i.archivedAt).map((item) => ({ item, tr: traitsOf(item) }))
  if (pool.length === 0) return { ok: false, reason: 'Your closet is empty. Add a few pieces or pick from the Starter Wardrobe.' }

  const useWeather = input.mode === 'weather' && input.tempC !== null
  const temp = input.tempC ?? 18
  const fits = (e: Entry) => !useWeather || (e.tr.tempMin - TEMP_SLACK <= temp && temp <= e.tr.tempMax + TEMP_SLACK)
  const silOk = (e: Entry) => input.silhouette === 'any' || e.tr.silhouette === input.silhouette

  const of = (pred: (e: Entry) => boolean) => pool.filter((e) => pred(e) && fits(e))
  const baseTops = of((e) => e.item.category === 'tops' && e.tr.layer === 'base')
  const midTops = of((e) => e.item.category === 'tops' && e.tr.layer === 'mid')
  const bottoms = of((e) => e.item.category === 'bottoms')
  const dresses = of((e) => e.item.category === 'dresses')
  const outers = of((e) => e.item.category === 'outerwear')
  const shoes = of((e) => e.item.category === 'shoes')
  const bags = pool.filter((e) => e.item.category === 'bags')
  const sunglasses = pool.filter((e) => isEyewear(e.item) && /sunglass/.test(`${e.item.subcategory ?? ''} ${e.item.name}`.toLowerCase()))
  const clearGlasses = pool.filter((e) => isEyewear(e.item) && !sunglasses.includes(e))
  const caps = pool.filter((e) => isHeadwear(e.item) && fits(e))
  const headphones = pool.filter((e) => isHeadphones(e.item))
  const belts = pool.filter((e) => e.item.category === 'accessories' && /belt/.test(`${e.item.subcategory ?? ''} ${e.item.name}`.toLowerCase()))

  const anyTop = baseTops.length + midTops.length > 0
  if (!dresses.length && (!anyTop || !bottoms.length)) {
    const allTops = pool.some((e) => e.item.category === 'tops')
    const allBottoms = pool.some((e) => e.item.category === 'bottoms')
    if (!allTops && !pool.some((e) => e.item.category === 'dresses')) return { ok: false, reason: 'Add at least one top (or a dress) to build a look.' }
    if (!allBottoms && !pool.some((e) => e.item.category === 'dresses')) return { ok: false, reason: 'Add at least one bottom (jeans, trousers, a skirt) to build a look.' }
    return { ok: false, reason: `Nothing in your closet fits ${temp}° yet. Try the Randomizer, or add pieces for this weather.` }
  }

  const needsLayer = useWeather && temp <= 12
  const wantsOuter = useWeather ? temp <= 18 : rng() < 0.4
  const avoid = new Set(input.avoid ?? [])

  for (let attempt = 0; attempt < 60; attempt++) {
    const chosen: Entry[] = []
    const useDress = dresses.length > 0 && (!anyTop || !bottoms.length || rng() < 0.3)
    if (useDress) {
      chosen.push(pick(dresses, rng)!)
    } else {
      const top = pick(baseTops.length ? baseTops : midTops, rng)!
      const bottom = pick(bottoms, rng)!
      chosen.push(top, bottom)
      // Одинаковый яркий цвет сверху и снизу — пробуем ещё раз (монохром из нейтральных допустим).
      const tc = top.item.primaryColor
      if (tc && tc === bottom.item.primaryColor && !NEUTRALS.has(tc) && attempt < 40) continue
      if (top.tr.layer === 'base' && (needsLayer || (!useWeather && rng() < 0.25)) && midTops.length) {
        const mid = pick(midTops.filter((m) => m.item.primaryColor !== top.item.primaryColor || !midTops.some((x) => x.item.primaryColor !== top.item.primaryColor)), rng)
        if (mid) chosen.push(mid)
      }
    }
    if (wantsOuter && outers.length) chosen.push(pick(outers, rng)!)
    const shoe = pick(shoes, rng)
    if (shoe) chosen.push(shoe)
    // Аксессуары как в настоящем образе: максимум одни очки, одна сумка, одна кепка.
    const sunny = useWeather && (input.weather === 'sunny' || input.weather === 'hot')
    if (sunglasses.length && (sunny || (!useWeather && rng() < 0.3))) chosen.push(pick(sunglasses, rng)!)
    else if (clearGlasses.length && rng() < 0.35) chosen.push(pick(clearGlasses, rng)!)
    if (caps.length && rng() < (sunny ? 0.55 : 0.25)) chosen.push(pick(caps, rng)!)
    if (headphones.length && rng() < 0.3) chosen.push(pick(headphones, rng)!)
    if (bags.length && rng() < 0.6) chosen.push(pick(bags, rng)!)
    if (belts.length && !useDress && rng() < 0.25) chosen.push(belts[0])

    const core = chosen.filter((e) => ['tops', 'bottoms', 'dresses', 'outerwear'].includes(e.item.category))
    if (input.silhouette !== 'any' && !core.some(silOk)) continue
    const ids = chosen.map((e) => e.item.id)
    const key = outfitKey(ids)
    if (avoid.has(key) && attempt < 59) continue

    const notes: string[] = []
    if (useWeather) notes.push(`Picked for ${temp}°${needsLayer && chosen.some((e) => e.tr.layer === 'mid') ? ', with a warm layer' : ''}.`)
    else if (input.mode === 'weather') notes.push('No forecast yet, so the weather was not taken into account.')
    if (!shoe) notes.push('No shoes in your closet yet.')
    if (needsLayer && !outers.length) notes.push(`It's ${temp}° and there's no coat or jacket in your closet.`)
    if (input.silhouette !== 'any') notes.push(`Built around a ${input.silhouette} silhouette.`)
    return { ok: true, itemIds: ids, key, notes }
  }
  if (input.silhouette !== 'any') return { ok: false, reason: `Nothing ${input.silhouette} fits this weather yet. Try another silhouette.` }
  return { ok: false, reason: 'Could not put together a new look from what fits. Try the Randomizer.' }
}
