import type { Item } from '@/data/types'
import { traitsOf } from './item-traits'

export interface Trip {
  suitcaseId: string
  days: number
  activities: string[]
}

export const ACTIVITIES = [
  { value: 'city', label: 'City' },
  { value: 'work', label: 'Work' },
  { value: 'dinner', label: 'Dinners out' },
  { value: 'beach', label: 'Beach' },
  { value: 'active', label: 'Active' },
] as const

/**
 * Советы по сборам только из настоящих данных: длительность, упакованные вещи, прогноз (если он есть),
 * выбранные занятия. Ничего не выдумываем и не советуем «вообще».
 */
export function packingAdvice(input: { days: number; packed: Item[]; minTemp: number | null; maxTemp: number | null; activities: string[] }): string[] {
  const { days, packed, minTemp, maxTemp, activities } = input
  const n = (c: Item['category']) => packed.filter((i) => i.category === c).length
  const tops = n('tops')
  const bottoms = n('bottoms')
  const shoes = n('shoes')
  const outer = n('outerwear')
  const warmLayers = packed.filter((i) => i.category === 'tops' && traitsOf(i).layer === 'mid').length
  const out: string[] = []
  const word = (d: number) => (d === 1 ? 'day' : 'days')
  if (packed.length === 0) return [`${days} ${word(days)} and an empty suitcase. Let's start with the basics.`]
  if (tops + n('dresses') < Math.ceil(days / 2)) out.push(`${days} ${word(days)} and ${tops} ${tops === 1 ? 'top' : 'tops'}? Should we add another?`)
  if (bottoms === 0 && n('dresses') === 0) out.push('No bottoms packed yet.')
  if (shoes === 0) out.push('No shoes in the suitcase yet.')
  if (minTemp !== null && minTemp <= 8 && outer === 0) out.push(`It drops to ${minTemp}° there. A coat or jacket would help.`)
  if (minTemp !== null && minTemp <= 3 && warmLayers === 0) out.push(`${minTemp}° at night. Pack a sweater or hoodie.`)
  if (maxTemp !== null && maxTemp >= 26 && !packed.some((i) => traitsOf(i).tempMax >= 26 && i.category !== 'accessories' && i.category !== 'bags')) out.push(`It gets up to ${maxTemp}°. Nothing light is packed yet.`)
  if (activities.includes('dinner') && !packed.some((i) => traitsOf(i).styles.some((s) => s === 'going-out' || s === 'smart'))) out.push('Dinners out are on the list, and nothing dressy is packed yet.')
  if (activities.includes('beach') && !packed.some((i) => /swim|bikini/.test(`${i.subcategory ?? ''} ${i.name}`.toLowerCase()))) out.push('Beach is on the list. No swimwear packed yet.')
  return out
}
