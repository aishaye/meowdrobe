import type { Availability, Category, ItemSource, LocationKind } from '@meowdrobe/db'

export interface Location {
  id: string
  name: string
  kind: LocationKind
  sortOrder: number
  createdAt: string
}

export interface ItemImage {
  id: string
  itemId: string
  storagePath: string
  width: number | null
  height: number | null
  sortOrder: number
}

export interface Item {
  id: string
  locationId: string | null
  name: string
  category: Category
  subcategory: string | null
  primaryColor: string | null
  brand: string | null
  notes: string | null
  tags: string[]
  /** Сезоны: 'spring' | 'summer' | 'autumn' | 'winter'. */
  seasons: string[]
  availability: Availability
  source: ItemSource
  sourceSnapshotId: string | null
  favorite: boolean
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  images: ItemImage[]
}

export interface Snapshot {
  id: string
  locationId: string
  storagePath: string
  width: number | null
  height: number | null
  note: string | null
  createdAt: string
}

export interface Profile {
  id: string
  currentLocationId: string | null
  onboardingCompletedAt: string | null
  preferences: Record<string, unknown>
}

/** Поля, которые заполняет пользователь при создании вещи. */
export interface NewItem {
  name: string
  category: Category
  primaryColor: string | null
  locationId: string | null
  brand: string | null
  notes: string | null
  source: ItemSource
  sourceSnapshotId: string | null
  /** Необязательные атрибуты (Starter Wardrobe заполняет их; фото-вещи оставляют пустыми). */
  subcategory?: string | null
  tags?: string[]
  seasons?: string[]
}

export type ItemPatch = Partial<Pick<Item, 'name' | 'category' | 'primaryColor' | 'locationId' | 'brand' | 'notes' | 'availability' | 'favorite'>>

export interface NewSnapshot {
  locationId: string
  storagePath: string
  width: number | null
  height: number | null
  note: string | null
}

export interface PickedImage {
  uri: string
  width: number
  height: number
}

export interface PreparedImage {
  bytes: Uint8Array
  width: number
  height: number
  contentType: 'image/jpeg'
}

export type PickResult = { status: 'ok'; images: PickedImage[] } | { status: 'cancelled' } | { status: 'denied' }

export interface Outfit {
  id: string
  name: string
  notes: string | null
  /** В порядке sort_order. */
  itemIds: string[]
  createdAt: string
  updatedAt: string
}

export interface NewOutfit {
  name: string
  notes: string | null
  itemIds: string[]
}
