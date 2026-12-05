import { CATEGORY_LABELS, type Category } from '@meowdrobe/db'
import type { Item } from '@/data/types'
import { colorLabel } from './colors'

export interface ClosetFilter {
  query: string
  locationId: 'all' | 'unplaced' | string
  category: 'all' | Category
}

export const EMPTY_FILTER: ClosetFilter = { query: '', locationId: 'all', category: 'all' }

function haystack(item: Item): string {
  return [item.name, item.brand ?? '', item.subcategory ?? '', ...item.tags, item.primaryColor ?? '', colorLabel(item.primaryColor) ?? '', CATEGORY_LABELS[item.category], item.category].join(' ').toLowerCase()
}

export function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
}

/** Поиск по подстрокам: каждое слово запроса должно встретиться в name, brand, subcategory, tags, основном цвете или метке категории. */
export function filterItems(items: Item[], filter: ClosetFilter): Item[] {
  const tokens = filter.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const out = items.filter((item) => {
    if (filter.locationId === 'unplaced' && item.locationId !== null) return false
    if (filter.locationId !== 'all' && filter.locationId !== 'unplaced' && item.locationId !== filter.locationId) return false
    if (filter.category !== 'all' && item.category !== filter.category) return false
    if (tokens.length === 0) return true
    const hay = haystack(item)
    return tokens.every((tok) => hay.includes(tok))
  })
  return sortItems(out)
}

export function countByLocation(items: Item[]): { total: number; byLocation: Record<string, number>; unplaced: number } {
  const byLocation: Record<string, number> = {}
  let unplaced = 0
  for (const item of items) {
    if (item.locationId === null) unplaced += 1
    else byLocation[item.locationId] = (byLocation[item.locationId] ?? 0) + 1
  }
  return { total: items.length, byLocation, unplaced }
}
