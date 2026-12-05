import { z } from 'zod'

export const CATEGORIES = ['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'bags', 'accessories', 'other'] as const
export const LOCATION_KINDS = ['wardrobe', 'suitcase', 'room', 'storage', 'other'] as const
export const AVAILABILITY = ['available', 'packed', 'left_behind', 'unavailable'] as const
export const ITEM_SOURCES = ['photo', 'gallery', 'batch', 'snapshot', 'shopping', 'manual'] as const

export type Category = (typeof CATEGORIES)[number]
export type LocationKind = (typeof LOCATION_KINDS)[number]
export type Availability = (typeof AVAILABILITY)[number]
export type ItemSource = (typeof ITEM_SOURCES)[number]

export const categorySchema = z.enum(CATEGORIES)
export const locationKindSchema = z.enum(LOCATION_KINDS)
export const availabilitySchema = z.enum(AVAILABILITY)
export const itemSourceSchema = z.enum(ITEM_SOURCES)

/** Совпадает с check (length(name) between 1 and 60) в миграции 0002. */
export const locationNameSchema = z.string().trim().min(1).max(60)

export const CATEGORY_LABELS: Record<Category, string> = {
  tops: 'Tops',
  bottoms: 'Bottoms',
  dresses: 'Dresses & one-piece',
  outerwear: 'Outerwear',
  shoes: 'Shoes',
  bags: 'Bags',
  accessories: 'Accessories',
  other: 'Other',
}

export const LOCATION_KIND_LABELS: Record<LocationKind, string> = {
  wardrobe: 'Wardrobe',
  suitcase: 'Suitcase',
  room: 'Room',
  storage: 'Storage',
  other: 'Other',
}

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  available: 'Available',
  packed: 'Packed',
  left_behind: 'Left behind',
  unavailable: 'Temporarily unavailable',
}
